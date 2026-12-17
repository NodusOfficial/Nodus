import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const read=path=>readFile(resolve(root,path),"utf8");

test("Model UNO is the NODUS homepage",async()=>{
 const page=await read("model-uno.html");
 const build=await read("scripts/build-worker.mjs");
 const js=await read("model-uno.js");
 assert.match(build,/assets\["index\\.html"\] = assets\["model-uno\\.html"\]/);
 assert.match(page,/<title>NODUS — Model UNO<\\/title>/);
 assert.match(page,/COMMITMENT LEDGER/);
 assert.match(page,/id="uno-input"/);
 assert.match(page,/INDEPENDENT CORE/);
 assert.match(js,/fetch\("\/api\/model-uno\/analyse"/);
 assert.doesNotMatch(page,/client access|client gate|log in|sign in|login/i);
});
test("Model UNO explains its bounded evidence and autonomy limits",async()=>{
 const page=await read("model-uno.html");
 const engine=await read("engine/model-uno.js");
 assert.match(page,/explicit dates and owner labels/);
 assert.match(engine,/Only explicit wording and dates are extracted/);
 assert.match(engine,/No outcome learning is claimed/);
 assert.match(engine,/external_models_used:false/);
});
test("legacy entry URLs resolve to the public workbench, not private login pages",async()=>{
 const build=await read("scripts/build-worker.mjs");
 for(const route of ['"/access":"index.html"','"/work":"index.html"','"/workspace":"index.html"','"/feed":"index.html"','"/customer.html":"index.html"','"/customer-sales.html":"index.html"'])assert.ok(build.includes(route),"missing public alias "+route);
 for(const file of ['"access.html"','"access.js"','"workspace.html"','"workspace.js"','"workspace.css"','"supabase-config.js"','"customer-sales.html"','"customer-workspace-ui.js"','"billing-complete.html"'])assert.ok(!build.includes(file),"legacy private asset is still published: "+file);
 const redirects=await read("_redirects");
 assert.match(redirects,/^\/access \/ 302/m);
 assert.match(redirects,/^\/workspace \/ 302/m);
});

test("public intelligence endpoint uses Model UNO and retires the public LLM route",async()=>{
 const worker=await read("_worker.js");
 const build=await read("scripts/build-worker.mjs");
 assert.match(build,/api\/model-uno\/analyse/);
 assert.match(build,/This model-backed endpoint has been retired/);
 assert.match(worker,/path==="\/api\/model-uno\/analyse"/);
 assert.match(worker,/analyzeBusinessReality\(input\)/);
 assert.doesNotMatch(worker,/if\(path===\"\/api\/public\/work\"&&method===\"POST\"\)\{[\s\S]{0,2000}env\.AI\.run/);
});
test("the public asset manifest embeds Model UNO and supporting pages",async()=>{
 const build=await read("scripts/build-worker.mjs");
 for(const asset of ['"model-uno.html"','"model-uno.js"','"model-uno.css"','"assets/nodus-mark.svg"','"product.html"','"trust.html"'])assert.ok(build.includes(asset),"missing public asset "+asset);
 for(const route of ['"/product":"product.html"','"/trust":"trust.html"','"/feed":"index.html"','"/commitments":"index.html"'])assert.ok(build.includes(route),"missing route "+route);
});
test("product and trust pages remain available as supporting explanations",async()=>{
 const product=await read("product.html");
 const trust=await read("trust.html");
 assert.match(product,/deterministic engines/i);
 assert.match(product,/external customer messages/i);
 assert.match(trust,/not a security certification/i);
 assert.match(trust,/tenant-isolation acceptance testing/i);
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

test("production monitor verifies Model UNO instead of a model-backed workbench",async()=>{
 const workflow=await read(".github/workflows/production-monitor.yml");
 assert.match(workflow,/fetch_page "\/" \/tmp\/nodus-monitor\/home\.html/);
 assert.match(workflow,/fetch_page "\/model-uno\.js"/);
 assert.match(workflow,/api\/model-uno\/analyse/);
 assert.match(workflow,/independent-model-uno/);
 assert.doesNotMatch(workflow,/api\/public\/work/);
});
test("privacy and terms pages remain clearly marked as unreviewed drafts",async()=>{
 for(const file of ["privacy.html","terms.html"]){const html=await read(file);assert.match(html,/DRAFT — NOT LEGALLY REVIEWED/);assert.match(html,/must be reviewed|must be completed|working draft/i);}
});

test("public styles and scripts referenced by the workbench exist",async()=>{
 for(const file of ["model-uno.html","model-uno.js","model-uno.css","product.html","trust.html","assets/nodus-mark.svg"])await access(resolve(root,file));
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
 assert.doesNotMatch(build,/"customer-workspace-ui\.js"|"customer-workspace\.css"|"access\.js"|"workspace\.js"/);
});

test("legacy workspace URLs resolve to the public task interface while private browser assets stay unpublished",async()=>{
 const build=await read("scripts/build-worker.mjs");
 for(const route of ["/access","/workspace","/feed","/daily-briefings","/weekly-reports","/commitments","/opportunities","/risks","/clients","/projects","/tasks","/memory","/insights"])assert.ok(build.includes('"'+route+'":"index.html"'),"legacy route should open public workbench: "+route);
 assert.doesNotMatch(build,/"access\.js"|"workspace\.js"|"workspace\.css"|"supabase-config\.js"/);
});
