import test from "node:test";
import assert from "node:assert/strict";
import { canonicalPublicHttpsUrl, observePublicSource } from "../engine/public-source-observer.js";

function mockResponse(body, { status = 200, headers = {} } = {}) {
  return new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", ...headers } });
}

test("accepts public HTTPS URLs and rejects unsafe URL classes", () => {
  assert.equal(canonicalPublicHttpsUrl("https://example.com/about").hostname, "example.com");
  for (const url of [
    "http://example.com", "https://localhost", "https://127.0.0.1",
    "https://10.0.0.1", "https://service.internal", "https://user:pass@example.com",
    "https://example.com:8443"
  ]) assert.equal(canonicalPublicHttpsUrl(url), null, url);
});

test("captures a bounded public page as a first baseline", async () => {
  const result = await observePublicSource({
    url: "https://acme.example.org/",
    fetchImpl: async () => mockResponse("<html><head><title>Acme</title><meta name='description' content='Industrial analytics'></head><body><h1>Acme platform</h1><p>We provide industrial analytics for manufacturing teams.</p></body></html>", {
      headers: { etag: '"v1"' }
    })
  });
  assert.equal(result.status, "baseline");
  assert.equal(result.title, "Acme");
  assert.equal(result.etag, '"v1"');
  assert.ok(result.content_hash.length === 64);
});

test("detects changes against the prior content hash", async () => {
  const result = await observePublicSource({
    url: "https://acme.example.org/",
    previous: { content_hash: "old-hash" },
    fetchImpl: async () => mockResponse("<html><head><title>Acme pricing update</title></head><body><p>Acme has introduced a new annual pricing plan for industrial customers.</p></body></html>")
  });
  assert.equal(result.status, "changed");
  assert.equal(result.changed, true);
});

test("uses conditional requests and treats 304 as unchanged", async () => {
  let conditional = false;
  const result = await observePublicSource({
    url: "https://acme.example.org/",
    previous: { content_hash: "same", etag: '"v1"' },
    fetchImpl: async (_url, options) => {
      conditional = options.headers.get("if-none-match") === '"v1"';
      return new Response(null, { status: 304 });
    }
  });
  assert.equal(conditional, true);
  assert.equal(result.status, "unchanged");
});

test("rejects redirects and non-HTML responses", async () => {
  const redirect = await observePublicSource({ url: "https://acme.example.org/", fetchImpl: async () => new Response(null, { status: 302, headers: { location: "https://other.example.org/" } }) });
  assert.equal(redirect.reason, "redirect_not_allowed");
  const binary = await observePublicSource({ url: "https://acme.example.org/", fetchImpl: async () => new Response("not html", { headers: { "content-type": "application/octet-stream" } }) });
  assert.equal(binary.reason, "unsupported_content_type");
});

test("never follows redirects and rejects malformed source URLs", async () => {
  let called = false;
  const result = await observePublicSource({ url: "file:///etc/passwd", fetchImpl: async () => { called = true; } });
  assert.equal(result.status, "rejected");
  assert.equal(called, false);
});


test("detects changes beyond the stored excerpt window", async () => {
  const first = "<html><body><main><p>" + "a".repeat(1900) + "x</p></main></body></html>";
  const second = "<html><body><main><p>" + "a".repeat(1900) + "y</p></main></body></html>";
  const one = await observePublicSource({ url: "https://acme.example.org/", fetchImpl: async () => mockResponse(first) });
  const two = await observePublicSource({ url: "https://acme.example.org/", previous: { content_hash: one.content_hash }, fetchImpl: async () => mockResponse(second) });
  assert.equal(one.excerpt, two.excerpt);
  assert.equal(two.status, "changed");
});
