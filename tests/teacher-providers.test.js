import test from "node:test";
import assert from "node:assert/strict";
import { TeacherProvider, validateTeacherBaseUrl, DEFAULT_TEACHER_PROFILES, resolveProfileFromEnv } from "../engine/learning/teacher-providers.js";

const baseCfg = {
  id: "t_a", label: "Teacher A", kind: "anthropic_messages", model: "env:MODEL_A",
  apiKeyEnv: "KEY_A", baseUrl: "https://api.anthropic.com/v1", priceEnvPrefix: "TA"
};
const goodEnv = { KEY_A: "secret-key-123", MODEL_A: "model-a-1", TA_INPUT_USD_PER_MTOK: "3", TA_OUTPUT_USD_PER_MTOK: "15" };

test("base URL validation blocks non-HTTPS and private/metadata endpoints against SSRF", () => {
  assert.throws(() => validateTeacherBaseUrl("http://example.com"), /HTTPS/);
  assert.throws(() => validateTeacherBaseUrl("https://127.0.0.1/v1"), /private/);
  assert.throws(() => validateTeacherBaseUrl("https://169.254.169.254/latest"), /private/);
  assert.throws(() => validateTeacherBaseUrl("https://10.0.0.4/v1"), /private/);
  assert.throws(() => validateTeacherBaseUrl("https://192.168.1.1/v1"), /private/);
  assert.equal(validateTeacherBaseUrl("http://127.0.0.1:8080/v1", { allowLocalhost: true }), "http://127.0.0.1:8080/v1");
  assert.equal(validateTeacherBaseUrl("https://api.anthropic.com/v1/"), "https://api.anthropic.com/v1");
});

test("availability reports exact missing env blockers and descriptors never leak API keys", () => {
  const p = new TeacherProvider(baseCfg, { env: {} });
  const codes = p.availability().blockers.map(b => b.code);
  assert.deepEqual(codes, ["MISSING_CREDENTIAL", "MISSING_MODEL", "MISSING_PRICE_TABLE"]);
  assert.equal(p.descriptor().ready_for_paid_calls, false);
  const p2 = new TeacherProvider(baseCfg, { env: goodEnv });
  const d = p2.descriptor();
  assert.equal(d.ready_for_paid_calls, true);
  assert.ok(!JSON.stringify(d).includes("secret-key-123"));
});

test("Messages API adapter posts correct headers/body and computes exact usage cost", async () => {
  let captured = null;
  const fetchImpl = async (url, init) => {
    captured = { url, headers: init.headers, body: JSON.parse(init.body) };
    return new Response(JSON.stringify({ content: [{ type: "text", text: "{\"ok\":true}" }], usage: { input_tokens: 1000, output_tokens: 500 }, id: "msg_1" }), { status: 200 });
  };
  const p = new TeacherProvider(baseCfg, { fetchImpl, env: goodEnv });
  const r = await p.complete({ system: "sys", prompt: "hello", maxOutputTokens: 200 });
  assert.equal(captured.url, "https://api.anthropic.com/v1/messages");
  assert.equal(captured.headers["x-api-key"], "secret-key-123");
  assert.equal(captured.headers["anthropic-version"], "2023-06-01");
  assert.equal(r.origin, "external_teacher_api");
  assert.ok(Math.abs(r.cost_usd - (1000 * 3 + 500 * 15) / 1e6) < 1e-12);
});

test("OpenAI-compatible adapter uses bearer auth and parses choices/usage", async () => {
  let captured = null;
  const fetchImpl = async (url, init) => {
    captured = { url, headers: init.headers, body: JSON.parse(init.body) };
    return new Response(JSON.stringify({ choices: [{ message: { content: "{\"ok\":1}" } }], usage: { prompt_tokens: 200, completion_tokens: 100 } }), { status: 200 });
  };
  const cfg = { id: "t_b", kind: "openai_compatible", model: "env:MODEL_B", apiKeyEnv: "KEY_B", baseUrl: "https://api.example.com/v1", inputPricePerMillionUsd: 2, outputPricePerMillionUsd: 8 };
  const p = new TeacherProvider(cfg, { fetchImpl, env: { KEY_B: "k2", MODEL_B: "m2" } });
  const r = await p.complete({ prompt: "hi" });
  assert.equal(captured.url, "https://api.example.com/v1/chat/completions");
  assert.equal(captured.headers.authorization, "Bearer k2");
  assert.equal(captured.body.response_format.type, "json_object");
  assert.ok(Math.abs(r.cost_usd - (200 * 2 + 100 * 8) / 1e6) < 1e-12);
});

test("provider handles HTTP 429/500 errors, timeouts and prompt/response bounds safely", async () => {
  const p429 = new TeacherProvider(baseCfg, { fetchImpl: async () => new Response(JSON.stringify({ error: { message: "quota" } }), { status: 429 }), env: goodEnv });
  await assert.rejects(() => p429.complete({ prompt: "x" }), e => e.code === "TEACHER_QUOTA_OR_RATE_LIMIT");
  const p500 = new TeacherProvider(baseCfg, { fetchImpl: async () => new Response("upstream failure", { status: 503 }), env: goodEnv });
  await assert.rejects(() => p500.complete({ prompt: "x" }), e => e.httpStatus === 503);
  const slowFetch = (url, init) => new Promise((resolve, reject) => {
    init.signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })));
  });
  const pTimeout = new TeacherProvider({ ...baseCfg, timeoutMs: 1000 }, { fetchImpl: slowFetch, env: goodEnv });
  await assert.rejects(() => pTimeout.complete({ prompt: "x" }), e => e.code === "TEACHER_TIMEOUT");
  await assert.rejects(() => p429.complete({ prompt: "x".repeat(80001) }), /80,000/);
});

test("cost estimation requires explicit price table and default profiles resolve env cleanly", () => {
  const p = new TeacherProvider(baseCfg, { env: { KEY_A: "k", MODEL_A: "m" } });
  assert.throws(() => p.estimateMaxCostUsd({ prompt: "abc", maxOutputTokens: 100 }), /price table/);
  assert.equal(DEFAULT_TEACHER_PROFILES.length, 2);
  const resolved = resolveProfileFromEnv(DEFAULT_TEACHER_PROFILES[0], { VISHN_TEACHER_A_MODEL: "m1", VISHN_TEACHER_A_INPUT_USD_PER_MTOK: "3", VISHN_TEACHER_A_OUTPUT_USD_PER_MTOK: "15" });
  assert.equal(resolved.model, "m1");
  assert.equal(resolved.inputPricePerMillionUsd, 3);
});
