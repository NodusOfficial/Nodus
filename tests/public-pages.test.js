import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const read=path=>readFile(resolve(root,path),"utf8");

test("the public site exposes the complete NODUS product and its real workspace entry",async()=>{
 const page=await read("index.html");
 const workspace=await read("workspace.html");
 const workspaceJs=await read("workspace.js");
 const planner=await read("nodus-intel.js");
 const trust=await read("trust.html");
 const accessPage=await read("access.html");
 const build=await read("scripts/build-worker.mjs");
 assert.match(page,/<title>NODUS — Business intelligence that moves work forward/);
 assert.match(page,/BUSINESS INTELLIGENCE · EXECUTION · ASSURANCE/);
 assert.match(page,/href="\/access"/);
 assert.match(page,/id="capabilities"/);
 assert.match(page,/Observe\. Understand\.|Observe\. Understand/);
 assert.doesNotMatch(page,/Client access|Pilot|GUEST ASSET CREATION|REVENUE PIPELINE INTEGRITY SYSTEM/i);
 assert.match(workspace,/<title>NODUS — Business workspace/);
 assert.match(workspace,/NODUS Intelligence/);
 assert.match(workspace,/Work queue/);
 assert.doesNotMatch(workspace,/data-route="\/daily-briefings"|data-route="\/weekly-reports"|Client access/i);
 assert.match(workspace,/src="\/nodus-intel\.js"/);
 assert.match(workspaceJs,/NODUS_INTEL\.buildWorkPlan/);
 assert.match(workspaceJs,/business_work_plans/);
 assert.match(workspaceJs,/create-plan-tasks/);
 assert.match(planner,/independent_of_external_models:true/);
 assert.match(planner,/rankWorkspaceRecords/);
 assert.match(trust,/Evidence before assertion/);
 assert.match(trust,/Approval before consequence/);
 assert.match(trust,/No fictional autonomy/);
 assert.match(accessPage,/Create or access your private NODUS workspace/);
 assert.match(accessPage,/assets\/nodus-logo\.png/);
 assert.match(build,/"nodus-intel\.js"/);
 assert.match(build,/"nodus-experience\.css"/);
 assert.match(build,/"\/trust":"trust.html"/);
 assert.match(build,/"\/access":"access.html"/);
 assert.match(build,/"\/workspace":"workspace.html"/);
 assert.match(build,/"\/intelligence":"workspace.html"/);
 assert.match(await read("supabase/migrations/20261218190000_business_work_plans.sql"),/enable row level security/);
 assert.match(await read("supabase/migrations/20261218193000_business_work_plans_editor_policy.sql"),/private\.is_org_editor/);
});
test("the contact page submits to the real lead endpoint",async()=>{
 const page=await read("contact.html");
 const script=await read("nodus-site.js");
 const build=await read("scripts/build-worker.mjs");
 assert.match(page,/<title>NODUS — Request a revenue pipeline review<\/title>/);
 assert.match(page,/id="lead-form"/);
 assert.match(page,/name="email"/);
 assert.match(page,/name="company"/);
 assert.match(page,/name="need"/);
 assert.match(page,/id="form-status"/);
 assert.match(script,/fetch\("\/api\/leads"/);
 assert.match(build,/"\/contact":"contact.html"/);
 assert.match(build,/"founder.html"/);
 assert.match(build,/"\/founder":"founder.html"/);
 assert.match(build,/"contact.html"/);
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
 for(const route of ['"/access":"access.html"','"/work":"micro-work.html"','"/founder":"founder.html"','"/workspace":"workspace.html"','"/feed":"workspace.html"','"/daily-briefings":"workspace.html"','"/weekly-reports":"workspace.html"'])assert.ok(build.includes(route),"missing route "+route);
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
 for(const asset of ['"micro-work.html"','"micro-work.js"','"micro-work.css"','"experience.css"','"contact.html"','"founder.html"','"customer.html"','"customer-sales.html"','"customer-sales-import.js"','"customer-sales-import-loader.js"','"customer-workspace.css"','"customer-workspace-ui.js"','"customers.html"','"sales.html"','"product.html"','"trust.html"','"nodus-intel.js"','"nodus-experience.css"'])assert.ok(build.includes(asset),"missing public asset "+asset);
 for(const route of ['"/product":"index.html"','"/trust":"trust.html"','"/pricing":"index.html"','"/contact":"contact.html"','"/demo":"operating-cycle.html"','"/operating-cycle":"operating-cycle.html"','"/pilot":"pilot.html"','"/customer.html":"customer.html"','"/customer-sales":"customer-sales.html"','"/customer-sales.html":"customer-sales.html"','"/customers.html":"customers.html"','"/sales.html":"sales.html"','"/billing.html":"index.html"'])assert.ok(build.includes(route),"unexpected public route "+route);
});

test("the public product site explains evidence, authority and current limits",async()=>{
 const page=await read("index.html");
 const trust=await read("trust.html");
 assert.match(page,/Observe\. Understand\.|Observe\. Understand/);
 assert.match(trust,/Evidence before assertion/);
 assert.match(trust,/Approval before consequence/);
 assert.match(trust,/No fictional autonomy/);
 assert.match(trust,/not a security certification or independent audit/i);
 assert.match(trust,/not represented as live capabilities/i);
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

test("production monitor checks the rebuilt NODUS product and workspace",async()=>{
 const workflow=await read(".github/workflows/production-monitor.yml");
 assert.match(workflow,/fetch_page "\/" \/tmp\/nodus-monitor\/home\.html/);
 assert.match(workflow,/fetch_page "\/access" \/tmp\/nodus-monitor\/access\.html/);
 assert.match(workflow,/fetch_page "\/workspace" \/tmp\/nodus-monitor\/workspace\.html/);
 assert.match(workflow,/fetch_page "\/trust" \/tmp\/nodus-monitor\/trust\.html/);
 assert.match(workflow,/fetch_page "\/nodus-intel\.js"/);
 assert.match(workflow,/fetch_page "\/nodus-experience\.css"/);
 assert.match(workflow,/NODUS — Business intelligence that moves work forward/);
 assert.match(workflow,/BUSINESS INTELLIGENCE · EXECUTION · ASSURANCE/);
 assert.match(workflow,/NODUS deterministic business-work planner/);
 assert.match(workflow,/Evidence before assertion/);
 assert.doesNotMatch(workflow,/api\/public\/work|api\/guest\/renewal/);
 assert.match(workflow,/Client access/);
 assert.match(workflow,/GUEST ASSET CREATION/);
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
 assert.ok(build.includes('"/work":"micro-work.html"'));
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
