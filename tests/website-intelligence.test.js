import { readFile } from "node:fs/promises";
import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWebsiteUrl, parseWebsiteHtml, buildWebsiteReport, investigateWebsite } from "../engine/website-intelligence.js";

test("website URL validation rejects private hosts, credentials and non-web protocols",()=>{
 assert.equal(normalizeWebsiteUrl("example.com").href,"https://example.com/");
 for(const value of [
  "http://localhost/admin",
  "http://127.0.0.1/",
  "http://169.254.169.254/latest/meta-data/",
  "http://[::1]/",
  "https://user:pass@example.com/",
  "file:///etc/passwd",
  "https://example.com:8443/"
 ])assert.throws(()=>normalizeWebsiteUrl(value),undefined,value);
});

test("HTML extraction captures page identity, headings, descriptions and calls to action without scripts",()=>{
 const html=`<!doctype html><html><head><title>Northstar Systems</title><meta name="description" content="Operations software for distributors."><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><header><a href="/about">About us</a><a href="/contact">Contact sales</a></header><main><h1>Operations software for distributors</h1><h2>Manage orders and inventory</h2><p>Northstar helps distribution teams coordinate orders.</p><script>window.secret = "ignore this fake heading";</script><button>Request a review</button></main></body></html>`;
 const page=parseWebsiteHtml(html,"https://northstar.example/");
 assert.equal(page.title,"Northstar Systems");
 assert.equal(page.description,"Operations software for distributors.");
 assert.deepEqual(page.headings.h1,["Operations software for distributors"]);
 assert.ok(page.anchors.some(item=>item.label==="Contact sales"));
 assert.deepEqual(page.buttons,["Request a review"]);
 assert.doesNotMatch(page.body_text,/ignore this fake heading/);
 assert.equal(page.viewport_present,true);
});

test("website report grounds findings and recommendations in retrieved page evidence",()=>{
 const page=parseWebsiteHtml(`<html><head><title>Northstar</title><meta name="description" content="Distribution operations."><meta name="viewport" content="width=device-width"></head><body><h1>Distribution operations</h1><h2>Inventory control</h2><p>Tools for distributors and retail teams.</p><a href="/contact">Contact sales</a></body></html>`,"https://northstar.example/");
 const report=buildWebsiteReport([page]);
 assert.equal(report.kind,"website_intelligence");
 assert.equal(report.execution.model_required,false);
 assert.equal(report.retrieval.pages_retrieved,1);
 assert.ok(report.audience_language_signals.includes("distributors"));
 assert.ok(report.conversion_actions_detected.includes("Contact sales"));
 assert.ok(Array.isArray(report.recommendations));
 assert.ok(report.evidence[0].quotes.includes("Distribution operations"));
 assert.ok(report.limitations.some(item=>item.includes("not a complete crawl")));
 assert.ok(report.findings.every(item=>["supported_by_retrieval","needs_review"].includes(item.evidence_status)));
 assert.equal(report.evidence_verification.scope.includes("does not verify business claims"),true);
 assert.equal(report.execution.model_inference_used,false);
 assert.deepEqual(report.execution.workers,["retrieval","extraction","positioning_signals","conversion_signals","evidence_checks"]);
});

test("investigation follows only same-origin public HTML links and caps the crawl",async()=>{
 const calls=[];
 const pages={
  "https://northstar.example/":`<html><head><title>Northstar</title><meta name="description" content="Distribution platform"></head><body><h1>Northstar distribution platform</h1><p>Tools for wholesale teams.</p><a href="/about">About</a><a href="/product">Product</a><a href="/pricing">Pricing</a><a href="https://outside.example/">External</a><a href="/contact">Contact</a></body></html>`,
  "https://northstar.example/about":`<html><head><title>About Northstar</title></head><body><h1>About the company</h1><p>Northstar serves distributors.</p></body></html>`,
  "https://northstar.example/product":`<html><head><title>Product</title></head><body><h1>Inventory product</h1><p>Order management.</p></body></html>`,
  "https://northstar.example/pricing":`<html><head><title>Pricing</title></head><body><h1>Plans</h1><p>Pricing available by subscription.</p></body></html>`
 };
 const fetchImpl=async url=>{
  calls.push(url);
  const html=pages[url];
  if(!html)return new Response("missing",{status:404});
  return new Response(html,{status:200,headers:{"content-type":"text/html; charset=utf-8"}});
 };
 const report=await investigateWebsite("https://northstar.example/",{fetchImpl});
 assert.ok(calls.length>=3&&calls.length<=4);
 assert.ok(report.retrieval.pages_retrieved>=3&&report.retrieval.pages_retrieved<=4);
 assert.ok(report.pages.some(page=>page.url.endsWith("/about")));
 assert.ok(!report.pages.some(page=>page.url.includes("outside.example")));
 assert.ok(report.commercial_language_signals.includes("pricing"));
});

test("investigation rejects a redirect into a private network before fetching it",async()=>{
 const calls=[];
 const fetchImpl=async url=>{
  calls.push(url);
  return new Response(null,{status:302,headers:{location:"http://127.0.0.1/private"}});
 };
 await assert.rejects(()=>investigateWebsite("https://northstar.example/",{fetchImpl}),/not eligible/);
 assert.equal(calls.length,1);
});

test("the public composer and Worker build route the real website investigator",async()=>{
 const [home,workbench,client,builder]=await Promise.all([
  readFile(new URL("../index.html",import.meta.url),"utf8"),
  readFile(new URL("../micro-work.html",import.meta.url),"utf8"),
  readFile(new URL("../micro-work.js",import.meta.url),"utf8"),
  readFile(new URL("../scripts/build-worker.mjs",import.meta.url),"utf8")
 ]);
 assert.match(home,/name="website_url"/);
 assert.match(workbench,/name="website_url"/);
 assert.match(client,/\/api\/website\/intelligence/);
 assert.match(client,/addWebsiteReport/);
 assert.match(builder,/engine\/website-intelligence\.js/);
 assert.match(builder,/api\/website\/intelligence/);
});
