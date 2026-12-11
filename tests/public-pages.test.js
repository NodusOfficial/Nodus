import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pages = ["assessment.html","agent.html","architecture.html","trust.html","privacy.html","terms.html"];
const publicPages = ["index.html","system.html","pipeline-check.html","platform.html",...pages,"desktop-download.html","customer.html","customer-sales.html","billing.html","insights/pipeline-hygiene.html","contact.html","pilot.html"];

test("legacy platform route redirects to the new product homepage", async () => {
  const html=await readFile(resolve(root,"platform.html"),"utf8");
  assert.match(html,/location\.replace\("\/"\)/);
  assert.match(html,/rel="canonical"/);
});

test("public pages use the shared NODUS core stylesheet", async () => {
  for (const page of pages) {
    const html = await readFile(resolve(root,page),"utf8");
    assert.match(html,/<title>[^<]+<\/title>/,page+" needs a title");
    assert.match(html,/name="description"/,page+" needs a description");
    assert.match(html,/href="\/enterprise\.css"/,page+" must use the shared design system");
    assert.match(html,/href="\/core\.css"/,page+" must load the shared NODUS core styles");
    assert.doesNotMatch(html,/neural-ui\.js/,page+" must not load the retired UI experiment");
  }
});

test("public page assets resolve to files in the deployment root", async () => {
  for (const page of publicPages) {
    const html = await readFile(resolve(root,page),"utf8");
    if (pages.includes(page)) {
      assert.ok(html.includes('href="/core.css"'),page+" must load the shared NODUS core stylesheet");
      assert.ok(!html.includes("neural.css")&&!html.includes("neural-ui.js"),page+" must not load the retired UI experiment");
    }
    if (page==="index.html") {
      assert.ok(html.includes("<title>NODUS — Intelligence into execution</title>"),"homepage must establish the NODUS product position");
      assert.match(html,/id="platform"/,"homepage must explain the operating platform");
      assert.match(html,/id="agent"/,"homepage must explain the specialised agent");
      assert.match(html,/PRODUCT CONSOLE/,"homepage must distinguish the real agent product from a static dashboard");
      assert.match(html,/Run the free assessment/,"homepage must offer a free, useful first task");
      assert.match(html,/continuous sales operations/i,"homepage must explain the paid recurring product");
      assert.match(html,/id="trust"/,"homepage must disclose operating principles");
      assert.ok(html.includes('href="/system.html"'),"homepage must link to the complete system overview");
      assert.match(html,/href="\/customer\.html"/,"homepage must link to the customer workspace");
      assert.match(html,/href="\/contact\.html"/,"homepage must provide an inbound commercial enquiry path");
    }
    const refs=[...html.matchAll(/(?:href|src)="(\/[^"]+)"/g)].map(match=>match[1]);
    for(const ref of refs){const path=ref.split(/[?#]/)[0];if(!/\.(?:html|css|js|svg|png|webp|woff2?)$/i.test(path))continue;await access(resolve(root,"."+path));}
  }
});

test("commercial access page has no fixed tiers or payment processing", async () => {
  const html=await readFile(resolve(root,"billing.html"),"utf8");
  assert.match(html,/Access is arranged/);
  assert.match(html,/no fixed public payment tiers/i);
  assert.match(html,/contact\.html/);
  const visible = html.replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<script[\s\S]*?<\/script>/gi, "");
  assert.doesNotMatch(visible,/PayPal|Starter|Growth|USD 299|transaction reference/i);
  assert.match(visible,/no fixed public payment tiers, online checkout or automated subscriptions/i);
});

test("contact page submits a scoped enquiry to the public lead intake", async () => {
  const html=await readFile(resolve(root,"contact.html"),"utf8");
  assert.match(html,/id="contact-form"/);
  assert.ok(html.includes('fetch("/api/leads"'));
  assert.match(html,/Do not include customer names/);
});

test("architecture and trust pages disclose current product boundaries", async () => {
  const architecture=await readFile(resolve(root,"architecture.html"),"utf8");
  const trust=await readFile(resolve(root,"trust.html"),"utf8");
  assert.match(architecture,/separate Worker/i);
  assert.match(architecture,/not autonomously/i);
  assert.match(trust,/does not claim a security certification/i);
  assert.match(trust,/independent security review/i);
});

test("sales page describes supervised rather than autonomous execution", async () => {
  const sales=await readFile(resolve(root,"agent.html"),"utf8");
  assert.match(sales,/SUPERVISED SALES OPERATIONS/);
  assert.match(sales,/External CRM and communication execution are not enabled/);
  assert.doesNotMatch(sales,/NODUS \/ AUTONOMOUS SALES OPERATIONS/);
  assert.match(sales,/private access code/i);
  const visible=sales.replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<script[\s\S]*?<\/script>/gi, "");
  assert.doesNotMatch(visible,/PayPal|USD 299|Starter|Growth/i);
});

test("advanced-mode Worker embeds all public product and brand assets", async () => {
  const build=await readFile(resolve(root,"scripts/build-worker.mjs"),"utf8");
  for(const asset of [...publicPages,...pages,"pipeline-check.js","enterprise.css","core.css","site.css","site.js","experience.css","experience.js","desktop-download.html","customer-workspace.css","nodus-mark.svg","nodus-lockup.svg"])
    assert.ok(build.includes('"'+asset+'"'),"Worker asset manifest must include "+asset);
});

test("NODUS supplied six-node logo is used in the mark and wordmark", async () => {
  const mark=await readFile(resolve(root,"nodus-mark.svg"),"utf8");
  const lockup=await readFile(resolve(root,"nodus-lockup.svg"),"utf8");
  assert.match(mark,/six connected gold nodes/i);
  assert.match(mark,/viewBox="0 0 160 160"/);
  assert.match(mark,/data:image\/webp;base64,/);
  assert.match(lockup,/six-node NODUS emblem/i);
  assert.match(lockup,/href="\/nodus-mark\.svg"/);
  assert.match(lockup,/>NODUS<\/text>/);
});

test("desktop client is a restricted native shell, not an invented offline CRM", async () => {
  const rust=await readFile(resolve(root,"desktop/src-tauri/src/main.rs"),"utf8");
  const config=await readFile(resolve(root,"desktop/src-tauri/tauri.conf.json"),"utf8");
  const workflow=await readFile(resolve(root,".github/workflows/desktop-release.yml"),"utf8");
  assert.match(rust,/nodus-official\.pages\.dev/);
  assert.match(rust,/on_navigation/);
  assert.match(config,/"identifier": "com\.nodus\.salesoperations"/);
  assert.match(workflow,/windows-latest/);
  assert.match(workflow,/macos-latest/);
  assert.match(workflow,/ubuntu-(?:latest|22\.04|24\.04)/);
});

test("pipeline check performs a private browser-only CSV review", async () => {
  const html=await readFile(resolve(root,"pipeline-check.html"),"utf8");
  const js=await readFile(resolve(root,"pipeline-check.js"),"utf8");
  assert.match(html,/file stays in this browser/i);
  assert.match(html,/accept=".csv,text\\/csv"/);
  assert.match(js,/URL\.createObjectURL/);
  assert.doesNotMatch(js,/\\bfetch\\s*\\(/,"the CSV module must not send file contents to a server");
  assert.match(js,/function parseCSV/);
  assert.match(js,/function analyse/);
});

test("pipeline assessment is an honest aggregate self-assessment with an opt-in lead path", async () => {
  const html=await readFile(resolve(root,"assessment.html"),"utf8");
  assert.match(html,/self-reported/i);
  assert.match(html,/sales forecast or prediction of revenue/i);
  assert.match(html,/\/api\/leads/);
  assert.match(html,/Do not submit customer names or confidential records/i);
});

test("complete system overview discloses architecture, disciplines, controls and readiness", async () => {
  const html=await readFile(resolve(root,"system.html"),"utf8");
  for(const term of ["Data & business context","Deterministic intelligence","Bounded reasoning","Execution control plane","Verification & learning","Sales operations","Revenue intelligence","Marketing operations","Independent security assurance","Customer proof and recurring revenue"])
    assert.ok(html.toLowerCase().includes(term.toLowerCase()),"system overview must include "+term);
  assert.match(html,/NOT YET DEPLOYED/);
  assert.match(html,/Payment processing/);
  assert.ok(html.includes("contact.html"));
});
