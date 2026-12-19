import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const read=path=>readFile(resolve(root,path),"utf8");

test("Vishn AI homepage introduces the research organisation and working product",async()=>{
 const page=await read("index.html");
 assert.match(page,/<title>Vishn AI — Intelligence for business operations<\/title>/);
 assert.match(page,/INDEPENDENT AI RESEARCH & ENGINEERING/);
 assert.match(page,/Research is the work/);
 assert.match(page,/Vishn/);
 assert.ok(page.includes('href="/research"'));
 assert.ok(page.includes('href="/assurance"'));
 assert.doesNotMatch(page,/NODUS|Qwen|Llama|Claude/);
});

test("Vishn Operations uses local CSV parsing and its model-independent engine",async()=>{
 const page=await read("assurance.html");
 const script=await read("assurance.js");
 const engine=await read("engine/operations-intelligence.js");
 assert.match(page,/NO LANGUAGE MODEL/);
 assert.match(page,/NO FILE UPLOAD/);
 assert.match(page,/id="invoices"/);
 assert.match(page,/id="analyse"/);
 assert.match(page,/id="agent-list"/);
 assert.match(script,/import \{ runOperationsIntelligence \}/);
 assert.match(script,/import \{ parseCsvRecords \}/);
 assert.doesNotMatch(script,/env\.AI|Workers AI|\/api\/chat|fetch\s*\(/i);
 assert.match(script,/Synthetic sample loaded locally\. No customer information is used\./);
 assert.match(engine,/external_model_calls:0/);
});

test("specialist evidence handling distinguishes verified records from missing external documents",async()=>{
 const engine=await read("engine/operations-intelligence.js");
 const tests=await read("tests/operations-intelligence.test.js");
 assert.match(engine,/needs_review/);
 assert.match(engine,/external_evidence_not_supplied/);
 assert.match(tests,/does not claim an external commitment document was verified when it was not supplied/);
});

test("research section publishes a protocol without presenting pending work as a result",async()=>{
 const page=await read("research.html");
 const protocol=await read("research/experiments/001-specialist-routing/protocol.md");
 assert.match(page,/PROTOCOL REGISTERED · RESULTS PENDING/);
 assert.match(page,/Synthetic fixtures only/);
 assert.match(protocol,/Falsification criteria/);
 assert.match(protocol,/results pending/i);
 assert.match(protocol,/not for estimating real-world precision/i);
});

test("the contact page directs enquiries to the public repository without exposing private contact details",async()=>{
 const page=await read("contact.html");
 assert.match(page,/<title>Contact — Vishn AI<\/title>/);
 assert.match(page,/github\.com\/Vishn-AI\/VishnAI\/issues/);
 assert.doesNotMatch(page,/mailto:|PayPal|NODUS/);
});

test("public and authenticated routes are separated while work routes to model-independent Operations",async()=>{
 const build=await read("scripts/build-worker.mjs");
 for(const route of ['"/assurance":"assurance.html"','"/operations":"assurance.html"','"/work":"assurance.html"','"/access":"access.html"','"/founder":"founder.html"','"/workspace":"workspace.html"','"/feed":"workspace.html"'])assert.ok(build.includes(route),"missing route "+route);
 const redirects=await read("_redirects");
 assert.doesNotMatch(redirects,/^\/(access|access\.html|workspace|workspace\.html|feed|daily-briefings|weekly-reports)\s+\/\s+302/m);
});

test("the public asset manifest embeds the research site and independent product engine",async()=>{
 const build=await read("scripts/build-worker.mjs");
 for(const asset of ['"index.html"','"research.html"','"assurance.html"','"assurance.js"','"assurance.css"','"vishn.css"','"vishn.js"','"engine/operations-intelligence.js"','"engine/csv.js"'])assert.ok(build.includes(asset),"missing public asset "+asset);
 assert.doesNotMatch(build,/"micro-work\.html"|"micro-work\.js"|"micro-work\.css"/);
});

test("the product page explains its actual operating limits",async()=>{
 const page=await read("assurance.html");
 assert.match(page,/Not an audit opinion/);
 assert.match(page,/cannot authenticate bank settlement/);
 assert.match(page,/candidate duplicate is not proof/);
 assert.match(page,/NO AUTOMATIC LEDGER CHANGES/);
});

test("operating-cycle proof keeps calculations separate from claims",async()=>{
 const html=await read("operating-cycle.html");
 const js=await read("operating-cycle.js");
 assert.match(html,/Run the operating cycle/);
 assert.match(html,/VALUE UNDER REVIEW/);
 assert.match(html,/does not prove that revenue was recovered/i);
 assert.match(js,/from "\.\/sales-engine\.js"/);
 assert.match(js,/analyzeSalesPipeline/);
});

test("privacy and terms pages remain clearly marked as unreviewed drafts",async()=>{
 for(const file of ["privacy.html","terms.html"]){const html=await read(file);assert.match(html,/DRAFT — NOT LEGALLY REVIEWED/);assert.match(html,/must be reviewed|must be completed|working draft/i);}
});

test("public styles and scripts referenced by Vishn Operations exist",async()=>{
 for(const file of ["assurance.html","assurance.js","assurance.css","engine/commercial-assurance.js","engine/operations-intelligence.js","engine/csv.js","research.html","vishn.css","vishn.js"])await access(resolve(root,file));
});

test("pipeline check remains browser-only and uses dark styling",async()=>{
 const html=await read("pipeline-check.html");
 const js=await read("pipeline-check.js");
 assert.match(html,/file stays on this device|customer records remain on this device/i);
 assert.match(html,/color-scheme:dark/);
 assert.match(js,/function parseCSV/);
 assert.doesNotMatch(js,/\bfetch\s*\(/);
});

test("Cloudflare Worker asset publication rebases and rebuilds after concurrent main updates",async()=>{
 const workflow=await read(".github/workflows/checks.yml");
 assert.match(workflow,/for attempt in 1 2 3/);
 assert.match(workflow,/git fetch origin main/);
 assert.match(workflow,/git reset --hard origin\/main/);
 assert.match(workflow,/npm run build/);
 assert.match(workflow,/git push origin HEAD:main/);
 assert.match(workflow,/Could not publish the generated Worker manifest/);
});

test("workspace commercial settings do not expose public subscription checkout",async()=>{
 const ui=await read("workspace.js");
 assert.match(ui,/Commercial engagement/);
 assert.match(ui,/directly/);
 assert.doesNotMatch(ui,/Starter · \$99|Growth · \$299|startCheckout\(plan\)|data-checkout/);
});

test("workspace briefing and operational assets can be exported with source data preserved",async()=>{
 const ui=await read("workspace.js");
 assert.match(ui,/const briefingDocument=/);
 assert.match(ui,/const assetDocument=/);
 assert.match(ui,/data-export-briefing=/);
 assert.match(ui,/data-export-asset=/);
 assert.match(ui,/async function wireDocumentDownloads\(\)/);
 assert.match(ui,/operational_briefing_analyses/);
 assert.match(ui,/source_refs/);
 assert.match(ui,/application\/json;charset=utf-8/);
 assert.match(ui,/text\/markdown;charset=utf-8/);
});

test("backend intelligence engines remain available for future continuity work",async()=>{
 const worker=await read("_worker.js");
 const customerEngine=await read("engine/customer-sales.js");
 const centralEngine=await read("engine/central-intelligence.js");
 assert.match(worker,/from "\.\/engine\/customer-sales\.js"/);
 assert.match(customerEngine,/from "\.\/central-intelligence\.js"/);
 assert.match(centralEngine,/from "\.\/sales-agent\.js"/);
 const build=await read("scripts/build-worker.mjs");
 for(const asset of ["workspace.html","workspace.css","workspace.js","supabase-config.js","access.html","access.css","access.js"])assert.ok(build.includes('"'+asset+'"'),"private workspace asset must be embedded: "+asset);
});

test("persistent business routes remain authenticated while the public Operations workbench stays open",async()=>{
 const build=await read("scripts/build-worker.mjs");
 assert.ok(build.includes('"/work":"assurance.html"'));
 assert.ok(build.includes('"/assurance":"assurance.html"'));
 assert.ok(build.includes('"/access":"access.html"'));
 assert.ok(build.includes('"/workspace":"workspace.html"'));
 for(const route of ["/feed","/daily-briefings","/weekly-reports","/commitments","/opportunities","/risks","/clients","/projects","/tasks","/memory","/insights","/assets","/intelligence"])assert.ok(build.includes('"'+route+'":"workspace.html"'),"persistent route must open authenticated workspace: "+route);
 const accessPage=await read("access.html");
 const auth=await read("access.js");
 assert.match(accessPage,/id="access-form"/);
 assert.match(auth,/signInWithOtp/);
 assert.match(auth,/new URL\("\/workspace",location.origin\)/);
 assert.match(auth,/shouldCreateUser:true/);
 assert.match(auth,/location\.replace\("\/workspace"\)/);
});
