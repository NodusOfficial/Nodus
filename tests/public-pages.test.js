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
 assert.ok(page.includes('href="/research"'));
 assert.ok(page.includes('href="/assurance"'));
 assert.doesNotMatch(page,/NODUS|Qwen|Llama|Claude/);
});

test("Vishn Operations uses local CSV parsing and its model-independent engine",async()=>{
 const page=await read("assurance.html"),script=await read("assurance.js"),engine=await read("engine/independent-orchestrator.js"),wrangler=await read("wrangler.toml");
 assert.match(page,/NO LANGUAGE MODEL/);assert.match(page,/NO FILE UPLOAD/);
 for(const id of ["leads","invoices","payments","contracts","commitments","analyse","agent-list","work-product-list"])assert.ok(page.includes('id="'+id+'"'),"missing product control "+id);
 assert.match(script,/import \{ runIndependentOrchestration \}/);
 assert.match(script,/import \{ parseCsvRecords \}/);
 assert.doesNotMatch(script,/env\.AI|Workers AI|\/api\/chat|fetch\s*\(/i);
 assert.match(script,/Synthetic sample loaded locally\. No customer information is used\./);
 assert.match(engine,/model_calls:0/);assert.match(engine,/Promise\.allSettled/);assert.doesNotMatch(wrangler,/^\[ai\]/m);
});

test("independent orchestration demo maps every specialist to a visible card",async()=>{
 const page=await read("agent.html"),script=await read("agent.js");
 for(const key of ["receivables_agent","pipeline_agent","commitments_agent","opportunity_agent"]){
  assert.ok(page.includes('data-agent="'+key+'"'),"missing visible agent "+key);
  assert.ok(script.includes(key),"missing agent renderer "+key);
 }
 assert.match(script,/record_id/);
});

test("research index links implementation notes without claiming novelty",async()=>{
 const page=await read("research.html"),note1=await read("research-assurance.html"),note2=await read("research-orchestration.html");
 assert.ok(page.includes("/research/assurance"));assert.ok(page.includes("/research/orchestration"));
 assert.match(note1,/ENGINEERING RESEARCH NOTE 001/);
 assert.match(note2,/ENGINEERING RESEARCH NOTE 002/);
 assert.match(note2,/does not claim a new foundation model/);
 assert.match(note2,/Outputs are useful and accurate on live customer data\.\s*<\/td><td>Not yet established/);
});

test("the contact page directs enquiries to the public repository without exposing private contact details",async()=>{
 const page=await read("contact.html");
 assert.match(page,/<title>Contact — Vishn AI<\/title>/);
 assert.match(page,/github\.com\/Vishn-AI\/VishnAI\/issues/);
 assert.doesNotMatch(page,/mailto:|PayPal|NODUS/);
});

test("public and authenticated routes are separated while work routes to model-independent Operations",async()=>{
 const build=await read("scripts/build-worker.mjs");
 for(const route of ['"/assurance":"assurance.html"','"/operations":"assurance.html"','"/work":"assurance.html"','"/agent":"agent.html"','"/research":"research.html"','"/research/assurance":"research-assurance.html"','"/research/orchestration":"research-orchestration.html"','"/access":"access.html"','"/founder":"founder.html"','"/workspace":"workspace.html"','"/feed":"workspace.html"'])assert.ok(build.includes(route),"missing route "+route);
 const redirects=await read("_redirects");
 assert.doesNotMatch(redirects,/^\/(access|access\.html|workspace|workspace\.html|feed|daily-briefings|weekly-reports)\s+\/\s+302/m);
});

test("the public asset manifest embeds the research site and independent product engine",async()=>{
 const build=await read("scripts/build-worker.mjs");
 for(const asset of ['"index.html"','"research.html"','"research-assurance.html"','"research-orchestration.html"','"assurance.html"','"assurance.js"','"assurance.css"','"agent.html"','"agent.js"','"vishn.css"','"vishn.js"','"engine/independent-orchestrator.js"','"engine/csv.js"'])assert.ok(build.includes(asset),"missing public asset "+asset);
 assert.doesNotMatch(build,/"micro-work\.html"|"micro-work\.js"|"micro-work\.css"/);
});

test("the product page explains its actual operating limits",async()=>{
 const page=await read("assurance.html");
 assert.match(page,/Not an audit opinion/);
 assert.match(page,/cannot authenticate bank settlement/);
 assert.match(page,/candidate duplicate is not proof/i);
 assert.match(page,/NO AUTOMATIC LEDGER CHANGES/);
});

test("operating-cycle proof keeps calculations separate from claims",async()=>{
 const html=await read("operating-cycle.html"),js=await read("operating-cycle.js");
 assert.match(html,/Run the operating cycle/);assert.match(html,/VALUE UNDER REVIEW/);
 assert.match(html,/does not prove that revenue was recovered/i);
 assert.match(js,/from "\.\/sales-engine\.js"/);assert.match(js,/analyzeSalesPipeline/);
});

test("privacy and terms pages remain clearly marked as unreviewed drafts",async()=>{
 for(const file of ["privacy.html","terms.html"]){const html=await read(file);assert.match(html,/DRAFT — NOT LEGALLY REVIEWED/);assert.match(html,/must be reviewed|must be completed|working draft/i);}
});

test("public styles and scripts referenced by Vishn Operations exist",async()=>{
 for(const file of ["assurance.html","assurance.js","assurance.css","engine/commercial-assurance.js","engine/independent-orchestrator.js","engine/csv.js","research.html","research-assurance.html","research-orchestration.html","vishn.css","vishn.js"])await access(resolve(root,file));
});

test("pipeline check remains browser-only and uses dark styling",async()=>{
 const html=await read("pipeline-check.html"),js=await read("pipeline-check.js");
 assert.match(html,/file stays on this device|customer records remain on this device/i);
 assert.match(html,/color-scheme:dark/);assert.match(js,/function parseCSV/);
 assert.doesNotMatch(js,/\bfetch\s*\(/);
});

test("Cloudflare Worker asset publication rebases and rebuilds after concurrent main updates",async()=>{
 const workflow=await read(".github/workflows/checks.yml");
 assert.match(workflow,/for attempt in 1 2 3/);assert.match(workflow,/git fetch origin main/);
 assert.match(workflow,/git reset --hard origin\/main/);assert.match(workflow,/npm run build/);
 assert.match(workflow,/git push origin HEAD:main/);
 assert.match(workflow,/Could not publish the generated Worker manifest/);
});

test("workspace commercial settings do not expose public subscription checkout",async()=>{
 const ui=await read("workspace.js");
 assert.match(ui,/Commercial engagement/);assert.match(ui,/directly/);
 assert.doesNotMatch(ui,/Starter · \$99|Growth · \$299|startCheckout\(plan\)|data-checkout/);
});

test("workspace briefing and operational assets can be exported with source data preserved",async()=>{
 const ui=await read("workspace.js");
 assert.match(ui,/const briefingDocument=/);assert.match(ui,/const assetDocument=/);
 assert.match(ui,/data-export-briefing=/);assert.match(ui,/data-export-asset=/);
 assert.match(ui,/async function wireDocumentDownloads\(\)/);
 assert.match(ui,/operational_briefing_analyses/);assert.match(ui,/source_refs/);
 assert.match(ui,/application\/json;charset=utf-8/);assert.match(ui,/text\/markdown;charset=utf-8/);
});

test("backend intelligence engines remain available for future continuity work",async()=>{
 const worker=await read("_worker.js"),customerEngine=await read("engine/customer-sales.js"),centralEngine=await read("engine/central-intelligence.js");
 assert.match(worker,/from "\.\/engine\/customer-sales\.js"/);
 assert.match(customerEngine,/from "\.\/central-intelligence\.js"/);
 assert.match(centralEngine,/from "\.\/sales-agent\.js"/);
 const build=await read("scripts/build-worker.mjs");
 for(const asset of ["workspace.html","workspace.css","workspace.js","supabase-config.js","access.html","access.css","access.js"])assert.ok(build.includes('"'+asset+'"'),"private workspace asset must be embedded: "+asset);
});

test("persistent business routes remain authenticated while the public Operations workbench stays open",async()=>{
 const build=await read("scripts/build-worker.mjs");
 for(const route of ['"/work":"assurance.html"','"/assurance":"assurance.html"','"/access":"access.html"','"/workspace":"workspace.html"'])assert.ok(build.includes(route));
 for(const route of ["/feed","/daily-briefings","/weekly-reports","/commitments","/opportunities","/risks","/clients","/projects","/tasks","/memory","/insights","/assets","/intelligence"])assert.ok(build.includes('"'+route+'":"workspace.html"'),"persistent route must open authenticated workspace: "+route);
 const accessPage=await read("access.html"),auth=await read("access.js");
 assert.match(accessPage,/id="access-form"/);assert.match(auth,/signInWithOtp/);
 assert.match(auth,/new URL\("\/workspace",location.origin\)/);assert.match(auth,/shouldCreateUser:true/);
 assert.match(auth,/location\.replace\("\/workspace"\)/);
});
