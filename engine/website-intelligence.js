import { handleGuestRenewal, refreshGuestWebsiteAsset } from "./guest-renewal.js";

const MAX_PAGES = 4;
const MAX_HTML_BYTES = 700_000;
const MAX_TEXT_CHARS = 5_000;
const FETCH_TIMEOUT_MS = 12_000;
const USER_AGENT = "NODUS-Website-Research/1.0 (+https://nodus-official.pages.dev/trust)";
const text = (value, limit = 1200) => typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, limit) : "";

function isBlockedHostname(hostname) {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
      host.endsWith(".internal") || host === "metadata.google.internal" || host === "metadata") return true;
  if (/^[0-9.]+$/.test(host) || host.includes(":")) return true;
  const labels = host.split(".");
  if (labels.length < 2 || labels.some(label => !label || label.length > 63)) return true;
  return false;
}

export function normalizeWebsiteUrl(value) {
  if (typeof value !== "string" || value.trim().length > 2048) throw new Error("Enter a valid public website URL.");
  let url;
  try { url = new URL(value.trim().includes("://") ? value.trim() : "https://" + value.trim()); }
  catch { throw new Error("The website URL is invalid."); }
  if (!["https:", "http:"].includes(url.protocol)) throw new Error("Only public HTTP and HTTPS websites can be investigated.");
  if (url.username || url.password) throw new Error("URLs containing credentials are not accepted.");
  if (url.port && !((url.protocol === "https:" && url.port === "443") || (url.protocol === "http:" && url.port === "80"))) {
    throw new Error("Non-standard website ports are not accepted.");
  }
  if (isBlockedHostname(url.hostname)) throw new Error("This host is not eligible for public website research.");
  url.hash = "";
  url.username = "";
  url.password = "";
  url.port = "";
  return url;
}

function decodeEntities(value) {
  return String(value || "").replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (match, entity) => {
    const key = entity.toLowerCase();
    if (key === "amp") return "&";
    if (key === "lt") return "<";
    if (key === "gt") return ">";
    if (key === "quot") return '"';
    if (key === "apos") return "'";
    if (key === "nbsp") return " ";
    const number = key.startsWith("#x") ? parseInt(key.slice(2), 16) : Number(key.slice(1));
    return Number.isFinite(number) && number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : match;
  });
}

function stripMarkup(value) {
  return decodeEntities(String(value || "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|template|iframe|nav|footer|header)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<br\s*\/?\s*>/gi, " ")
    .replace(/<\/(p|div|section|article|li|h[1-6]|main)>/gi, ". ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")).trim();
}

function attributes(tag) {
  const result = {};
  const source = tag.replace(/^<[^\s>]+|\/?\s*>$/g, "");
  const pattern = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>\x60]+)))?/g;
  let match;
  while ((match = pattern.exec(source))) result[match[1].toLowerCase()] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? "");
  return result;
}

function collectBlocks(html, tagName) {
  const blocks = [];
  const pattern = new RegExp("<" + tagName + "\\b[^>]*>([\\s\\S]*?)<\\/" + tagName + "\\s*>", "gi");
  let match;
  while ((match = pattern.exec(html)) && blocks.length < 40) {
    const value = text(stripMarkup(match[1]), 320);
    if (value) blocks.push(value);
  }
  return blocks;
}

export function parseWebsiteHtml(html, url) {
  const source = String(html || "");
  const titleMatch = source.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i);
  const metaDescription = [...source.matchAll(/<meta\b[^>]*>/gi)].map(match => attributes(match[0]))
    .find(attrs => ["description", "og:description", "twitter:description"].includes((attrs.name || attrs.property || "").toLowerCase()));
  const h1 = collectBlocks(source, "h1");
  const h2 = collectBlocks(source, "h2");
  const h3 = collectBlocks(source, "h3");
  const paragraphs = collectBlocks(source, "p").slice(0, 16);
  const anchors = [];
  for (const match of source.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a\s*>/gi)) {
    const attrs = attributes(match[0]);
    const label = text(stripMarkup(match[1]), 120);
    if (attrs.href && label && anchors.length < 100) anchors.push({ href: attrs.href, label });
  }
  const buttons = [];
  for (const match of source.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button\s*>/gi)) {
    const label = text(stripMarkup(match[1]), 120);
    if (label && buttons.length < 40) buttons.push(label);
  }
  const canonicalMatch = [...source.matchAll(/<link\b[^>]*>/gi)].map(match => attributes(match[0])).find(attrs => (attrs.rel || "").toLowerCase().split(/\s+/).includes("canonical"));
  const bodyText = stripMarkup(source).slice(0, MAX_TEXT_CHARS);
  const viewport = /<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(source);
  return {
    url: String(url),
    title: text(titleMatch ? stripMarkup(titleMatch[1]) : "", 220),
    description: text(metaDescription?.content || "", 320),
    canonical: text(canonicalMatch?.href || "", 500),
    headings: { h1, h2: h2.slice(0, 18), h3: h3.slice(0, 18) },
    paragraphs,
    anchors,
    buttons,
    body_text: bodyText,
    viewport_present: viewport,
    html_bytes: new TextEncoder().encode(source).length
  };
}

async function readBoundedBody(response) {
  const declared = Number(response.headers.get("content-length") || 0);
  if (declared > MAX_HTML_BYTES) throw new Error("Page exceeds the research size limit.");
  if (!response.body?.getReader) {
    const raw = await response.text();
    if (new TextEncoder().encode(raw).length > MAX_HTML_BYTES) throw new Error("Page exceeds the research size limit.");
    return raw;
  }
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_HTML_BYTES) {
      await reader.cancel();
      throw new Error("Page exceeds the research size limit.");
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder("utf-8", { fatal: false }).decode(merged);
}

async function fetchPublicHtml(initialUrl, fetchImpl) {
  let current = normalizeWebsiteUrl(initialUrl);
  for (let redirects = 0; redirects <= 3; redirects++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const response = await fetchImpl(current.toString(), {
        method: "GET", redirect: "manual", signal: controller.signal,
        headers: { "accept": "text/html,application/xhtml+xml;q=0.9", "user-agent": USER_AGENT }
      });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        if (redirects === 3) throw new Error("The website exceeded the redirect limit.");
        const location = response.headers.get("location");
        if (!location) throw new Error("The website returned an invalid redirect.");
        await response.body?.cancel();
        current = normalizeWebsiteUrl(new URL(location, current).toString());
        continue;
      }
      if (!response.ok) throw new Error("The website returned HTTP " + response.status + ".");
      const contentType = (response.headers.get("content-type") || "").toLowerCase();
      if (!contentType.includes("text/html") && !contentType.includes("application/xhtml+xml")) {
        throw new Error("The requested page is not HTML.");
      }
      const html = await readBoundedBody(response);
      return { url: current, html, status: response.status };
    } catch (error) {
      if (error?.name === "AbortError") throw new Error("The website did not respond within the research time limit.");
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error("The website could not be retrieved.");
}

function candidateLinks(page, origin) {
  const preferred = /about|product|service|solution|industry|customer|pricing|contact|company|platform|feature/i;
  const seen = new Set();
  return page.anchors.map(anchor => {
    try {
      const url = new URL(anchor.href, page.url);
      if (url.origin !== origin || !["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
      url.hash = "";
      if (url.search || url.pathname.length > 100 || /\.(?:pdf|png|jpe?g|gif|svg|webp|zip|css|js|xml)$/i.test(url.pathname)) return null;
      const key = url.toString().replace(/\/$/, "");
      if (seen.has(key)) return null;
      seen.add(key);
      const path = url.pathname.toLowerCase();
      const score = (preferred.test(anchor.label) ? 3 : 0) + (preferred.test(path) ? 4 : 0) + (path.split("/").filter(Boolean).length === 1 ? 1 : 0);
      return { url: url.toString(), label: anchor.label, score };
    } catch { return null; }
  }).filter(Boolean).sort((a, b) => b.score - a.score || a.url.localeCompare(b.url)).slice(0, MAX_PAGES - 1);
}

function includesAny(value, terms) {
  const lower = value.toLowerCase();
  return terms.filter(term => lower.includes(term));
}

function hasCompanyPage(page) {
  return new URL(page.url).pathname.split("/").filter(Boolean).some(segment =>
    ["about","company","who-we-are"].includes(segment.toLowerCase())
  );
}

function verifyFindingEvidence(finding, pages, failedPages, signals) {
  const sources = (finding.evidence || []).map(source => {
    const failed = failedPages.find(item => item.url === source.url);
    if (failed) return { ...source, evidence_status: "retrieval_failure_recorded" };
    const page = pages.find(item => item.url === source.url);
    if (!page) return { ...source, evidence_status: "source_not_in_retrieved_set" };
    const corpus = [page.title, page.description, ...page.headings.h1, ...page.headings.h2, ...page.headings.h3, ...page.paragraphs, page.body_text].join(" ");
    if (source.quote && corpus.includes(source.quote)) return { ...source, evidence_status: "quotation_present_in_retrieved_page" };
    const absenceChecks = {
      missing_page_title: !page.title,
      missing_meta_description: !page.description,
      missing_primary_heading: page.headings.h1.length === 0,
      missing_viewport_metadata: !page.viewport_present,
      no_detected_primary_cta: signals.ctas.length === 0,
      company_context_page_not_found: !pages.some(hasCompanyPage),
      pricing_information_not_detected: signals.pricing.length === 0,
      trust_information_not_detected: signals.trust.length === 0
    };
    if (absenceChecks[finding.id] === true) return { ...source, evidence_status: "absence_check_passed" };
    return { ...source, evidence_status: "not_supported_by_extracted_text" };
  });
  const supported = sources.length > 0 && sources.every(source =>
    source.evidence_status === "quotation_present_in_retrieved_page" ||
    source.evidence_status === "absence_check_passed" ||
    source.evidence_status === "retrieval_failure_recorded"
  );
  return { ...finding, evidence: sources, evidence_status: supported ? "supported_by_retrieval" : "needs_review" };
}

export function buildWebsiteReport(pages, failedPages = []) {
  const primary = pages[0];
  if (!primary) throw new Error("No website page was retrieved.");
  const allText = pages.map(page => [page.title, page.description, ...page.headings.h1, ...page.headings.h2, ...page.paragraphs, page.body_text].join(" ")).join(" ").slice(0, 18000);
  const nav = pages.flatMap(page => page.anchors.map(anchor => anchor.label)).filter(Boolean);
  const ctaTerms = /contact|book|demo|trial|start|talk|request|sign up|get started|buy|subscribe|schedule/i;
  const ctas = [...new Set([...nav, ...pages.flatMap(page => page.buttons)].filter(label => ctaTerms.test(label)))].slice(0, 12);
  const trustTerms = includesAny(allText, ["privacy policy", "terms of service", "security", "soc 2", "iso 27001", "gdpr", "data protection"]);
  const audienceTerms = includesAny(allText, ["small businesses", "enterprise", "enterprises", "startups", "developers", "teams", "agencies", "retailers", "manufacturers", "distributors", "consumers"]);
  const pricingSignals = includesAny(allText, ["pricing", "plans", "per month", "per user", "subscription", "contact sales"]);
  const internalPages = pages.map(page => ({ url: page.url, title: page.title, h1: page.headings.h1[0] || "", heading_count: page.headings.h1.length + page.headings.h2.length + page.headings.h3.length }));
  const findings = [];
  const add = (key, severity, statement, evidence, recommended_action) => findings.push({ id: key, severity, statement, evidence, recommended_action });
  if (!primary.title) add("missing_page_title", "high", "The homepage has no extractable HTML title.", [{ url: primary.url, quote: "No title element was found." }], "Add a concise, page-specific title that states the organisation and its primary offer.");
  if (!primary.description) add("missing_meta_description", "normal", "The homepage has no extractable meta description.", [{ url: primary.url, quote: "No meta description was found." }], "Write a factual description that explains the offer and intended audience.");
  if (!primary.headings.h1.length) add("missing_primary_heading", "high", "The homepage has no extractable H1 heading.", [{ url: primary.url, quote: "No H1 heading was found." }], "Add one clear primary heading that communicates the page's purpose.");
  if (primary.headings.h1.length > 1) add("multiple_primary_headings", "review", "The homepage contains multiple H1 headings; review the document hierarchy.", [{ url: primary.url, quote: primary.headings.h1.slice(0, 4).join(" | ") }]);
  if (!primary.viewport_present) add("missing_viewport_metadata", "normal", "The homepage does not declare a mobile viewport meta tag.", [{ url: primary.url, quote: "No viewport meta tag was found." }], "Declare a responsive viewport and verify the layout at mobile widths.");
  if (!ctas.length) add("no_detected_primary_cta", "high", "No common conversion or contact action label was detected in the retrieved pages.", [{ url: primary.url, quote: "No contact, trial, demo, purchase or start action label was detected." }], "Make the next customer action explicit and accessible from the primary page.");
  if (!pages.some(hasCompanyPage)) add("company_context_page_not_found", "review", "No clearly labelled company or about page was discovered within the crawl limit.", [{ url: primary.url, quote: "The bounded crawl did not discover an about or company route." }], "Expose a clear company or about page with verifiable organisation information.");
  if (!pricingSignals.length) add("pricing_information_not_detected", "review", "No pricing or commercial-plan language was detected in the retrieved page text.", [{ url: primary.url, quote: "No pricing, plan or subscription terms were detected." }], "Explain the commercial model or state clearly how buyers obtain pricing.");
  if (!trustTerms.length) add("trust_information_not_detected", "review", "No common privacy, security or data-protection terms were detected in retrieved text.", [{ url: primary.url, quote: "No common privacy or security terms were detected." }], "Provide accessible privacy and security information appropriate to the service.");
  if (failedPages.length) add("pages_not_retrieved", "review", failedPages.length + " discovered page(s) could not be retrieved.", failedPages.slice(0, 4).map(item => ({ url: item.url, quote: item.error })), "Check failed routes and confirm that public pages are accessible to normal visitors.");
  const checkedFindings = findings.map(item => verifyFindingEvidence(item, pages, failedPages, { ctas, pricing: pricingSignals, trust: trustTerms }));
  const evidence = [];
  for (const page of pages) {
    const quotes = [...page.headings.h1, ...page.headings.h2.slice(0, 4), ...page.paragraphs.slice(0, 4)].filter(Boolean).slice(0, 8);
    evidence.push({ url: page.url, title: page.title || page.url, quotes });
  }
  const offer = [...primary.headings.h1, ...primary.headings.h2.slice(0, 5), ...primary.paragraphs.slice(0, 5)].filter(Boolean).slice(0, 12);
  return {
    kind: "website_intelligence",
    version: "1.0.0",
    generated_at: new Date().toISOString(),
    retrieval: { status: "completed", pages_retrieved: pages.length, pages_failed: failedPages.length, page_limit: MAX_PAGES },
    business_identity: { page_title: primary.title, primary_heading: primary.headings.h1[0] || null, meta_description: primary.description || null },
    offer_signals: offer,
    audience_language_signals: audienceTerms,
    conversion_actions_detected: ctas,
    commercial_language_signals: pricingSignals,
    trust_language_signals: trustTerms,
    pages: internalPages,
    findings: checkedFindings,
    recommendations: checkedFindings.map(item => ({ finding_id: item.id, priority: item.severity, action: item.recommended_action || "Review the finding and decide whether an update is warranted.", evidence: item.evidence, evidence_status: item.evidence_status })),
    evidence_verification: {
      supported_findings: checkedFindings.filter(item => item.evidence_status === "supported_by_retrieval").length,
      findings_needing_review: checkedFindings.filter(item => item.evidence_status !== "supported_by_retrieval").length,
      scope: "Checks quotations and structural absence conditions against retrieved HTML; does not verify business claims or source authenticity."
    },
    evidence,
    limitations: [
      "This is a bounded public-page inspection, not a complete crawl or independent verification of the company.",
      "Audience and commercial terms are language signals, not confirmed customer segments, prices or business facts.",
      "A missing signal means it was not found within the retrieved pages and crawl limit; it does not prove the company lacks it.",
      "Website content can be incomplete, misleading or out of date. Findings require human review."
    ],
    execution: { mode: "deterministic_website_research", model_required: false, model_inference_used: false, worker_count: 5,
      workers: ["retrieval","extraction","positioning_signals","conversion_signals","evidence_checks"] }
  };
}

export async function investigateWebsite(value, { fetchImpl = fetch } = {}) {
  const start = normalizeWebsiteUrl(value);
  const fetched = await fetchPublicHtml(start.toString(), fetchImpl);
  const origin = fetched.url.origin;
  const pages = [parseWebsiteHtml(fetched.html, fetched.url.toString())];
  const failedPages = [];
  const candidates = candidateLinks(pages[0], origin);
  for (const candidate of candidates) {
    if (pages.length >= MAX_PAGES) break;
    try {
      const page = await fetchPublicHtml(candidate.url, fetchImpl);
      if (page.url.origin !== origin) continue;
      pages.push(parseWebsiteHtml(page.html, page.url.toString()));
    } catch (error) {
      failedPages.push({ url: candidate.url, error: text(error?.message, 180) || "Retrieval failed." });
    }
  }
  return buildWebsiteReport(pages, failedPages);
}

async function digest(value) {
  const bytes = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), item => item.toString(16).padStart(2, "0")).join("");
}

function sourceText(report) {
  const lines = ["NODUS PUBLIC WEBSITE RETRIEVAL", "Primary URL: " + report.pages[0].url];
  for (const page of report.evidence) {
    lines.push("", "PAGE: " + page.url, "TITLE: " + page.title);
    for (const quote of page.quotes) lines.push("EXTRACTED TEXT: " + quote);
  }
  return lines.join("\n").slice(0, 7900);
}

export async function rateLimitGuestResearch(request, db, env, purpose = "website-research") {
  const ip = request.headers.get("CF-Connecting-IP");
  if (!ip) return { allowed: false, unavailable: true };
  const salt = String(env.NODUS_RATE_LIMIT_SECRET || env.NODUS_ADMIN_TOKEN || "nodus-website-research-v1");
  const key = await digest(salt + ":" + text(purpose, 80) + ":" + ip);
  const now = Date.now(), windowMs = 60 * 60 * 1000;
  await db.prepare(`INSERT INTO request_rate_limits (bucket_key,window_started_at,request_count,updated_at)
    VALUES (?,?,1,?) ON CONFLICT(bucket_key) DO UPDATE SET
    request_count=CASE WHEN request_rate_limits.window_started_at<=? THEN 1 ELSE request_rate_limits.request_count+1 END,
    window_started_at=CASE WHEN request_rate_limits.window_started_at<=? THEN ? ELSE request_rate_limits.window_started_at END,
    updated_at=excluded.updated_at`).bind(key, now, new Date(now).toISOString(), now-windowMs, now-windowMs, now).run();
  const row = await db.prepare("SELECT window_started_at,request_count FROM request_rate_limits WHERE bucket_key=?").bind(key).first();
  return { allowed: Number(row?.request_count || 0) <= 3, retryAfter: Math.max(1, Math.ceil((Number(row?.window_started_at || now) + windowMs - now) / 1000)) };
}

export async function handleWebsiteIntelligence(request, env, dependencies = {}) {
  if (request.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: { allow: "POST", "cache-control": "no-store" } });
  const origin = request.headers.get("Origin");
  if (origin) {
    try { if (new URL(origin).host !== new URL(request.url).host) return Response.json({ error: "Origin not allowed" }, { status: 403 }); }
    catch { return Response.json({ error: "Invalid origin" }, { status: 403 }); }
  }
  const db = env.LEADS_DB || env.NODUS_DB;
  if (!db) return Response.json({ error: "Website research persistence is unavailable." }, { status: 503 });
  if (!(request.headers.get("Content-Type") || "").toLowerCase().includes("application/json")) return Response.json({ error: "JSON required." }, { status: 415 });
  const length = Number(request.headers.get("Content-Length") || 0);
  if (length > 3000) return Response.json({ error: "Request too large." }, { status: 413 });
  let raw, body;
  try { raw = await request.text(); if (raw.length > 3000) return Response.json({ error: "Request too large." }, { status: 413 }); body = JSON.parse(raw); }
  catch { return Response.json({ error: "A bounded JSON request is required." }, { status: 400 }); }
  let target;
  try { target = normalizeWebsiteUrl(body?.url); } catch (error) { return Response.json({ error: error.message }, { status: 400 }); }
  let limit;
  try { limit = await rateLimitGuestResearch(request, db, env, "website-research"); }
  catch (error) { return Response.json({ error: "Website research protection is unavailable. No retrieval was started.", diagnostic: env.NODUS_TEST_MODE ? text(error?.message, 240) : undefined }, { status: 503 }); }
  if (!limit.allowed) return Response.json({ error: limit.unavailable ? "A network identity is required for protected website research." : "Website research limit reached. Try again later." }, { status: limit.unavailable ? 503 : 429, headers: limit.retryAfter ? { "retry-after": String(limit.retryAfter) } : {} });
  let report;
  try { report = await investigateWebsite(target.toString(), { fetchImpl: dependencies.fetchImpl || fetch }); }
  catch (error) { return Response.json({ error: text(error?.message, 220) || "Website retrieval failed. No asset was created." }, { status: 422 }); }

  const content = sourceText(report);
  if (body.asset_id) {
    return refreshGuestWebsiteAsset(request, env, body.asset_id, report, report.pages[0].url, content);
  }
  const objective = text(body.objective, 1200) || "Investigate " + target.hostname + ": establish what the public website says the company offers, identify its audience and conversion signals, inspect its information structure, and recommend evidence-backed improvements.";
  const internalRequest = new Request(new URL("/api/guest/renewal", request.url), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "origin": new URL(request.url).origin,
      "cf-connecting-ip": request.headers.get("CF-Connecting-IP") || ""
    },
    body: JSON.stringify({
      asset_type: "business_work_assessment",
      objective,
      context: text(body.context, 1000) || "NODUS retrieved public website pages. Findings are based only on the captured page text and structural signals.",
      evidence: { title: "Public website retrieval — " + target.hostname, content }
    })
  });
  const createdResponse = await handleGuestRenewal(internalRequest, { ...env, NODUS_GUEST_AI_ENABLED: "false" });
  const created = await createdResponse.json();
  if (!createdResponse.ok || !created.asset?.id) return Response.json({ error: created.error || "The website was inspected, but the operational asset could not be persisted." }, { status: createdResponse.status || 503 });
  const now = new Date().toISOString();
  const interpretation = {
    ...created.asset.interpretation,
    mode: "deterministic_website_research",
    inference_status: "not_required",
    website_intelligence: report,
    worker_trace: [
      { worker: "website_retrieval", status: "completed", detail: "Retrieved " + report.retrieval.pages_retrieved + " same-origin public HTML page(s)." },
      { worker: "page_extraction", status: "completed", detail: "Extracted titles, descriptions, headings, text and navigation links." },
      { worker: "business_positioning", status: "completed", detail: "Identified offer and audience language signals without treating them as verified business facts." },
      { worker: "conversion_review", status: "completed", detail: "Checked visible calls to action and commercial-language signals." },
      { worker: "evidence_review", status: "completed", detail: "Attached page URLs and extracted quotations to the report; findings remain unverified." }
    ],
    operational_state: {
      ...created.asset.interpretation.operational_state,
      website_intelligence: report,
      evaluation: {
        ...created.asset.interpretation.operational_state?.evaluation,
        model_mode: "deterministic_website_research",
        inference_status: "not_required",
        inference_available: false,
        model_inference_used: false,
        observed_outcome: null,
        evaluation_status: "baseline_recorded_no_outcome_evidence"
      }
    }
  };
  const evidence = (created.asset.evidence || []).map(item => ({ ...item, sourceType: "retrieved_public_website", sourceUrl: target.toString(), status: "retrieved_unverified" }));
  try {
    const saved = await db.prepare("UPDATE guest_operational_assets SET interpretation_json=?,evidence_json=?,updated_at=? WHERE id=? AND expires_at>?")
      .bind(JSON.stringify(interpretation), JSON.stringify(evidence), now, created.asset.id, now).run();
    if (!saved.meta?.changes) throw new Error("Persisted asset could not be updated with website findings.");
  } catch (error) {
    console.error("NODUS website asset update failed", text(error?.message, 160));
    return Response.json({ error: "Website research ran, but the findings could not be attached to the persisted asset. No completed asset is being claimed." }, { status: 503 });
  }
  return Response.json({
    ...created,
    asset: { ...created.asset, evidence, interpretation },
    website_intelligence: report
  }, { status: 201, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}
