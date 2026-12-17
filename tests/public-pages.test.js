import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const read=path=>readFile(resolve(root,path),"utf8");

test("the public workbench is the NODUS homepage",async()=>{
 const page=await read("micro-work.html");
 const build=await read("scripts/build-worker.mjs");
 const js=await read("micro-work.js");
 assert.match(build,/assets\["index\.html"\] = assets\["micro-work\.html"\]/);
 assert.match(page,/<title>NODUS — Public Intelligence Workbench<\/title>/);
 assert.match(page,/A WORKING INTELLIGENCE SERVICE/);
 assert.match(page,/Give NODUS/);
 assert.match(page,/something real to work on/);
 assert.match(page,/name="task"/);
 assert.match(page,/name="input"/);
 assert.match(js,/fetch\("\/api\/public\/work"/);
 assert.match(page,/LIVE INFERENCE/);
 assert.match(page,/FAILURES SHOWN HONESTLY/);
 assert.doesNotMatch(page,/client access|client gate|log in|sign in|login/i);
 assert.doesNotMatch(page,/sales call|pricing tier|checkout/i);
});

test("the public workbench explains its actual operating boundary",async()=>{
 const page=await read("micro-work.html");
 assert.match(page,/Analyze supplied material/);
 assert.match(page,/summarize/);
 assert.match(page,/compare options/);
 assert.match(page,/extract facts/);
 assert.match(page,/small plans/);
 assert.match(page,/does not provide persistent business memory/i);
 assert.match(page,/continuous monitoring/i);
 assert.match(page,/business-system integrations/i);
 assert.match(page,/consistently and verify the results/i);
});

test("public and authenticated routes are separated without redirecting business work to the homepage",async()=>{
 const build=await read("scripts/build-worker.mjs");
 for(const route of ['"/access":"access.html"','"/work":"index.html"','"/workspace":"workspace.html"','"/feed":"workspace.html"','"/daily-briefings":"workspace.html"','"/weekly-reports":"workspace.html"'])assert.ok(build.includes(route),"missing route "+route);
 const redirects=await read("_redirects");
 assert.doesNotMatch(redirects,/^\/(access|access\.html|workspace|workspace\.html|feed|daily-briefings|weekly-reports)\s+\/\s+302/m);
});

test("public intelligence endpoint is real, bounded and stateless",async()=>{
 const worker=await read("_worker.js");
 const js=await read("micro-work.js");
 assert.match(worker,/path==="\/api\/public\/work"/);
 assert.match(worker,/public-micro-work-global/);
 assert.match(worker,/persisted:false/);
 assert.match(worker,/external_actions:false/);
 assert.match(js,/fetch\("\/api\/public\/work"/);
 assert.match(js,/TASK NOT COMPLETED/);
 assert.match(js,/No successful result is being claimed/);
});

test("the public asset manifest keeps only the pages needed to explain and use NODUS",async()=>{
 const build=await read("scripts/build-worker.mjs");
 for(const asset of ['"micro-work.html"','"micro-work.js"','"micro-work.css"','"experience.css"','"product.html"','"trust.html"'])assert.ok(build.includes(asset),"missing public asset "+asset);
 for(const route of ['"/product":"product.html"','"/trust":"trust.html"','"/pricing":"index.html"','"/contact":"index.html"','"/demo":"index.html"'])assert.ok(build.includes(route),"unexpected public route "+route);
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

test("public monitor verifies the workbench rather than a concept homepage",async()=>{
 const workflow=await read(".github/workflows/production-monitor.yml");
 assert.match(workflow,/fetch_page "\/" \/tmp\/nodus-monitor\/home\.html/);
 assert.match(workflow,/api\/health/);
 assert.match(workflow,/fetch_page "\/micro-work\.js"/);
 assert.match(workflow,/fetch_page "\/micro-work\.css"/);
 assert.match(workflow,/api\/public\/work/);
 assert.doesNotMatch(workflow,/NO ACCOUNT · NO CLIENT GATE|LIVE MICRO-WORK \/ NO ACCOUNT|NODUS \/ INTERACTIVE PRODUCT MODEL/);
});

test("privacy and terms pages remain clearly marked as unreviewed drafts",async()=>{
 for(const file of ["privacy.html","terms.html"]){const html=await read(file);assert.match(html,/DRAFT — NOT LEGALLY REVIEWED/);assert.match(html,/must be reviewed|must be completed|working draft/i);}
});

test("public styles and scripts referenced by the workbench exist",async()=>{
 for(const file of ["micro-work.html","micro-work.js","micro-work.css","experience.css","product.html","trust.html","assets/nodus-mark.svg"])await access(resolve(root,file));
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

test("public workbench stays open while persistent business routes use the authenticated workspace",async()=>{
 const build=await read("scripts/build-worker.mjs");
 assert.ok(build.includes('"/work":"index.html"'));
 assert.ok(build.includes('"/access":"access.html"'));
 assert.ok(build.includes('"/workspace":"workspace.html"'));
 for(const route of ["/feed","/daily-briefings","/weekly-reports","/commitments","/opportunities","/risks","/clients","/projects","/tasks","/memory","/insights","/assets","/intelligence"])assert.ok(build.includes('"'+route+'":"workspace.html"'),"persistent route must open authenticated workspace: "+route);
 const access=await read("access.html");
 const auth=await read("access.js");
 assert.match(access,/id="access-form"/);
 assert.match(auth,/signInWithOtp/);
 assert.match(auth,/new URL\("\/workspace",location.origin\)/);
 assert.match(auth,/shouldCreateUser:true/);
 assert.match(auth,/location\.replace\("\/workspace"\)/);
});

test("production monitor verifies public workbench separately from authenticated business routes",async()=>{
 const monitor=await read(".github/workflows/production-monitor.yml");
 assert.match(monitor,/Send secure sign-in link/);
 assert.match(monitor,/NODUS — Intelligence workspace/);
 assert.match(monitor,/\/daily-briefings/);
 assert.match(monitor,/\/weekly-reports/);
 assert.match(monitor,/\/workspace\.js/);
 assert.doesNotMatch(monitor,/Legacy route .* still exposes a private login screen/);
});
