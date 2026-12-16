const MAX_BODY_BYTES = 512 * 1024;
const MAX_EXCERPT_CHARS = 1800;

function isIpLiteral(hostname) {
  return /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname) || hostname.includes(":");
}

export function canonicalPublicHttpsUrl(input) {
  if (typeof input !== "string" || input.length > 2048) return null;
  let url;
  try { url = new URL(input.trim()); } catch { return null; }
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (url.protocol !== "https:" || url.username || url.password ||
      (url.port && url.port !== "443") || !host || isIpLiteral(host) ||
      !host.includes(".") || host === "localhost" ||
      /\.(localhost|local|internal|test|invalid|example)$/.test(host)) return null;
  url.hostname = host;
  url.port = "";
  url.hash = "";
  return url;
}

function decodeEntities(value) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

function extractPage(html) {
  const title = decodeEntities((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()).slice(0, 240);
  const descriptionTag = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["'][^>]*>/i)
    || html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["'][^>]*>/i);
  const description = decodeEntities(descriptionTag?.[1] || "").replace(/\s+/g, " ").trim().slice(0, 400);
  const mainContent = html.match(/<(main|article)\\b[^>]*>[\\s\\S]*?<\\/\\1>/i)?.[0] || html;
  const text = decodeEntities(mainContent
    .replace(/<(script|style|noscript|svg|template|nav|header|footer|aside)[^>]*>[\\s\\S]*?<\\/\\1>/gi, " ")
    .replace(/<!--[\\s\\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\\s+/g, " "))
    .trim();
  return { title, description, excerpt: text.slice(0, MAX_EXCERPT_CHARS), content_length: text.length, hash_text: text };
}

async function readBounded(response) {
  const declared = Number(response.headers.get("content-length") || 0);
  if (declared > MAX_BODY_BYTES) throw new Error("source_body_too_large");
  if (!response.body?.getReader) {
    const text = await response.text();
    if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) throw new Error("source_body_too_large");
    return text;
  }
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new Error("source_body_too_large");
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(merged);
}

async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Fetches a customer-supplied public HTTPS page as untrusted evidence.
 * Redirects are rejected, response size and content type are bounded, and
 * only the exact approved hostname is observed.
 */
export async function observePublicSource({ url: input, previous = {}, fetchImpl = fetch, now = new Date() } = {}) {
  const url = canonicalPublicHttpsUrl(input);
  if (!url) return { status: "rejected", reason: "source_url_not_allowed" };
  const headers = new Headers({ accept: "text/html,application/xhtml+xml,text/plain;q=0.8" });
  if (previous.etag) headers.set("if-none-match", previous.etag);
  if (previous.last_modified) headers.set("if-modified-since", previous.last_modified);

  let response;
  try {
    response = await fetchImpl(url.toString(), {
      method: "GET", headers, redirect: "manual",
      signal: AbortSignal.timeout(10000)
    });
  } catch (error) {
    return { status: "fetch_failed", reason: String(error?.message || error).slice(0, 160) };
  }
  if (response.status === 304) return { status: "unchanged", http_status: 304 };
  if (response.status >= 300 && response.status < 400) return { status: "rejected", reason: "redirect_not_allowed", http_status: response.status };
  if (!response.ok) return { status: "fetch_failed", reason: "http_error", http_status: response.status };
  const contentType = (response.headers.get("content-type") || "").toLowerCase();
  if (!/(text\/html|application\/xhtml\+xml|text\/plain)/.test(contentType)) {
    return { status: "rejected", reason: "unsupported_content_type", http_status: response.status };
  }

  let raw;
  try { raw = await readBounded(response); }
  catch (error) { return { status: "rejected", reason: String(error?.message || error), http_status: response.status }; }
  const page = extractPage(raw);
  if (page.excerpt.length < 40) return { status: "rejected", reason: "insufficient_readable_content", http_status: response.status };
  const contentHash = await sha256([page.title, page.description, page.hash_text].join("\n"));
  delete page.hash_text;
  const changed = Boolean(previous.content_hash && previous.content_hash !== contentHash);
  return {
    status: previous.content_hash ? (changed ? "changed" : "unchanged") : "baseline",
    changed,
    source_url: url.toString(),
    hostname: url.hostname,
    http_status: response.status,
    content_hash: contentHash,
    etag: (response.headers.get("etag") || "").slice(0, 500),
    last_modified: (response.headers.get("last-modified") || "").slice(0, 200),
    observed_at: (now instanceof Date ? now : new Date(now)).toISOString(),
    ...page
  };
}
