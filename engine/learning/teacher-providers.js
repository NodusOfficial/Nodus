/**
 * External teacher API adapters. Strictly separated from Vishn runtime inference.
 *
 * - Credentials come from environment variables or an explicit runtime-only
 *   secret field; descriptors never include secret values.
 * - Paid calls require explicit per-token prices so spend can be bounded.
 * - Custom base URLs are restricted against SSRF to private/loopback hosts unless
 *   explicitly enabled for local testing.
 */
import { isIP } from "node:net";

export const TEACHER_KINDS = Object.freeze(["anthropic_messages", "openai_compatible", "manual_intake"]);

function isPrivateIp(ip) {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  }
  if (isIP(ip) === 6) return ip === "::1" || ip.startsWith("fe80:") || ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("::ffff:127.");
  return false;
}

export function validateTeacherBaseUrl(value, { allowLocalhost = false } = {}) {
  let url;
  try { url = new URL(value); } catch { throw new Error("Teacher baseUrl must be a valid URL."); }
  if (url.protocol !== "https:" && !(allowLocalhost && url.protocol === "http:")) {
    throw new Error("Teacher baseUrl must use HTTPS.");
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (isPrivateIp(host)) {
    if (!allowLocalhost || !["127.0.0.1", "::1", "localhost"].includes(host)) {
      throw new Error("Teacher baseUrl resolves to a disallowed private address.");
    }
  }
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
    if (!allowLocalhost) throw new Error("Local/internal teacher hosts require allowLocalhost.");
  }
  return url.toString().replace(/\/$/, "");
}

export const DEFAULT_TEACHER_PROFILES = Object.freeze([
  {
    id: "teacher_messages_api",
    label: "External Teacher A — Messages API",
    kind: "anthropic_messages",
    model: "env:VISHN_TEACHER_A_MODEL",
    apiKeyEnv: "ANTHROPIC_API_KEY",
    baseUrl: "https://api.anthropic.com/v1",
    priceEnvPrefix: "VISHN_TEACHER_A"
  },
  {
    id: "teacher_openai_compatible",
    label: "External Teacher B — OpenAI-compatible API",
    kind: "openai_compatible",
    model: "env:VISHN_TEACHER_B_MODEL",
    apiKeyEnv: "OPENAI_API_KEY",
    baseUrl: "https://api.openai.com/v1",
    priceEnvPrefix: "VISHN_TEACHER_B"
  }
]);

export function resolveProfileFromEnv(profile, env = process.env) {
  const model = String(profile.model || "").startsWith("env:")
    ? env[String(profile.model).slice(4)] || ""
    : String(profile.model || "");
  const prefix = profile.priceEnvPrefix;
  const inputPrice = Number(profile.inputPricePerMillionUsd ?? (prefix ? env[`${prefix}_INPUT_USD_PER_MTOK`] : undefined));
  const outputPrice = Number(profile.outputPricePerMillionUsd ?? (prefix ? env[`${prefix}_OUTPUT_USD_PER_MTOK`] : undefined));
  return {
    ...profile,
    model,
    inputPricePerMillionUsd: Number.isFinite(inputPrice) && inputPrice >= 0 ? inputPrice : null,
    outputPricePerMillionUsd: Number.isFinite(outputPrice) && outputPrice >= 0 ? outputPrice : null,
    label: profile.label || profile.id
  };
}

export class TeacherProvider {
  constructor(config, { fetchImpl = globalThis.fetch, env = process.env } = {}) {
    if (!TEACHER_KINDS.includes(config?.kind)) throw new Error("Unsupported teacher provider kind: " + config?.kind);
    if (!config.id || !/^[a-zA-Z0-9_-]{2,64}$/.test(config.id)) throw new Error("Teacher id must be 2..64 safe characters.");
    this.config = { ...config };
    this.fetchImpl = fetchImpl;
    this.env = env;
    this.runtimeKey = config.apiKey || null;
    if (config.baseUrl && config.kind !== "manual_intake") {
      this.config.baseUrl = validateTeacherBaseUrl(config.baseUrl, { allowLocalhost: config.allowLocalhost === true });
    }
  }

  get apiKey() {
    return this.runtimeKey || this.env[this.config.apiKeyEnv] || null;
  }

  descriptor() {
    const resolved = resolveProfileFromEnv(this.config, this.env);
    const check = this.availability();
    let host = null;
    try { host = resolved.baseUrl ? new URL(resolved.baseUrl).host : null; } catch { host = null; }
    return {
      id: this.config.id,
      label: resolved.label,
      kind: this.config.kind,
      model: resolved.model || null,
      base_url_host: host,
      api_key_env: this.config.apiKeyEnv || null,
      credential_configured: Boolean(this.apiKey) || this.config.kind === "manual_intake",
      ready_for_paid_calls: check.available,
      blockers: check.blockers
    };
  }

  availability() {
    if (this.config.kind === "manual_intake") return { available: true, blockers: [] };
    const blockers = [];
    const resolved = resolveProfileFromEnv(this.config, this.env);
    if (!this.apiKey) blockers.push({ code: "MISSING_CREDENTIAL", env_var: this.config.apiKeyEnv, message: `Missing environment credential ${this.config.apiKeyEnv}.` });
    if (!resolved.model) blockers.push({ code: "MISSING_MODEL", env_var: String(this.config.model || "").startsWith("env:") ? this.config.model.slice(4) : null, message: "Teacher model name is not configured." });
    if (resolved.inputPricePerMillionUsd === null || resolved.outputPricePerMillionUsd === null) {
      blockers.push({ code: "MISSING_PRICE_TABLE", env_var: `${this.config.priceEnvPrefix || "VISHN_TEACHER"}_{INPUT,OUTPUT}_USD_PER_MTOK`, message: "Explicit input and output token prices are required to enforce spend caps." });
    }
    if (!this.fetchImpl) blockers.push({ code: "FETCH_UNAVAILABLE", env_var: null, message: "Fetch implementation is unavailable in this runtime." });
    return { available: blockers.length === 0, blockers };
  }

  estimateMaxCostUsd({ prompt, maxOutputTokens }) {
    const resolved = resolveProfileFromEnv(this.config, this.env);
    if (resolved.inputPricePerMillionUsd === null || resolved.outputPricePerMillionUsd === null) {
      throw new Error("Cannot estimate teacher call cost without an explicit price table.");
    }
    // Conservative 4 characters per token estimate for input bound.
    const estimatedInputTokens = Math.ceil(String(prompt).length / 3) + 256;
    const maxOutput = Math.max(1, Math.trunc(maxOutputTokens || this.config.maxOutputTokens || 1200));
    return (estimatedInputTokens * resolved.inputPricePerMillionUsd + maxOutput * resolved.outputPricePerMillionUsd) / 1e6;
  }

  async complete({ system = "", prompt, maxOutputTokens = 1400, temperature = 0.2, jsonMode = true }) {
    if (this.config.kind === "manual_intake") {
      throw new Error("Manual intake teacher does not call an external API; supply a reviewed lesson explicitly.");
    }
    const availability = this.availability();
    if (!availability.available) {
      const error = new Error("Teacher provider is unavailable: " + availability.blockers.map(b => b.code).join(", "));
      error.code = "TEACHER_UNAVAILABLE";
      error.blockers = availability.blockers;
      throw error;
    }
    if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 80000) {
      throw new Error("Teacher prompt must be non-empty and at most 80,000 characters.");
    }
    const resolved = resolveProfileFromEnv(this.config, this.env);
    const timeoutMs = Math.max(1000, Math.min(120000, this.config.timeoutMs || 45000));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const started = performance.now();
    try {
      let url, headers, body;
      if (this.config.kind === "anthropic_messages") {
        url = `${this.config.baseUrl || "https://api.anthropic.com/v1"}/messages`;
        headers = {
          "content-type": "application/json",
          "x-api-key": this.apiKey,
          "anthropic-version": "2023-06-01"
        };
        body = { model: resolved.model, max_tokens: maxOutputTokens, temperature, system, messages: [{ role: "user", content: prompt }] };
      } else {
        url = `${this.config.baseUrl || "https://api.openai.com/v1"}/chat/completions`;
        headers = { "content-type": "application/json", authorization: `Bearer ${this.apiKey}` };
        body = { model: resolved.model, max_tokens: maxOutputTokens, temperature, messages: [{ role: "system", content: system }, { role: "user", content: prompt }] };
        if (jsonMode) body.response_format = { type: "json_object" };
      }
      const response = await this.fetchImpl(url, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal
      });
      const rawText = await response.text();
      if (rawText.length > 2_000_000) throw new Error("Teacher response exceeded the 2 MB safety bound.");
      let payload = null;
      try { payload = JSON.parse(rawText); } catch { payload = null; }
      if (!response.ok) {
        const apiMessage = payload?.error?.message || rawText.slice(0, 240) || `HTTP ${response.status}`;
        const error = new Error(`Teacher API returned HTTP ${response.status}: ${apiMessage}`);
        error.code = response.status === 429 ? "TEACHER_QUOTA_OR_RATE_LIMIT" : "TEACHER_HTTP_ERROR";
        error.httpStatus = response.status;
        throw error;
      }
      let content, inputTokens, outputTokens;
      if (this.config.kind === "anthropic_messages") {
        content = Array.isArray(payload?.content) ? payload.content.filter(b => b.type === "text").map(b => b.text).join("\n") : "";
        inputTokens = Number(payload?.usage?.input_tokens) || 0;
        outputTokens = Number(payload?.usage?.output_tokens) || 0;
      } else {
        content = payload?.choices?.[0]?.message?.content || "";
        inputTokens = Number(payload?.usage?.prompt_tokens) || 0;
        outputTokens = Number(payload?.usage?.completion_tokens) || 0;
      }
      if (!content) throw new Error("Teacher API response contained no text content.");
      const costUsd = (inputTokens * resolved.inputPricePerMillionUsd + outputTokens * resolved.outputPricePerMillionUsd) / 1e6;
      return {
        text: content,
        origin: "external_teacher_api",
        external_model_used: true,
        provider_kind: this.config.kind,
        model: resolved.model,
        teacher_id: this.config.id,
        usage: { input_tokens: inputTokens, output_tokens: outputTokens, total_tokens: inputTokens + outputTokens },
        cost_usd: costUsd,
        latency_ms: Math.round(performance.now() - started),
        provider_request_id: response.headers?.get?.("x-request-id") || payload?.id || null
      };
    } catch (error) {
      if (error.name === "AbortError") {
        const timeoutError = new Error(`Teacher request timed out after ${timeoutMs} ms.`);
        timeoutError.code = "TEACHER_TIMEOUT";
        throw timeoutError;
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}
