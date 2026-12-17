import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const read=path=>readFile(resolve(root,path),"utf8");

test("secondary canonical NODUS pages retain their responsive design system",async()=>{
 for(const file of ["product.html","intelligence.html","product-assets.html","docs.html","trust.html","pricing.html","contact.html"]){
  const html=await read(file);
  assert.match(html,/<title>[^<]+<\/title>/,file+" title");
  assert.match(html,/href="\/nodus-site\.css"/,file+" stylesheet");
  assert.match(html,/experience\.css/,file+" unified design system");
  assert.match(html,/src="\/nodus-site\.js"/,file+" controller");
  assert.match(html,/data-mobile-toggle/,file+" mobile toggle");
  assert.match(html,/data-mobile-nav/,file+" mobile nav");
  assert.match(html,/class="site-footer"/,file+" footer");
 assert.match(html,/href="\/work"/);
 }
 const css=await read("nodus-site.css");
 assert.match(css,/prefers-reduced-motion/);
 assert.match(css,/backdrop-filter/);
 assert.match(css,/\.ledger-window/);
 assert.match(css,/\.page-layout/);
});

test("new homepage positions NODUS as business intelligence, not a chat-first assistant",async()=>{
 const html=await read("index.html");
 const js=await read("experience.js");
 const css=await read("experience.css");
 for(const phrase of ["See the business.","Move it forward.","BUSINESS REALITY &amp; EXECUTION SYSTEM","Intelligence first. Conversation when useful. Execution with control.","LIVE MICRO-WORK / NO ACCOUNT","Open the workbench"])assert.ok(html.includes(phrase),"homepage missing "+phrase);
 assert.match(html,/href="\/work"/);
 assert.doesNotMatch(html,/PREVIEW ENVIRONMENT|SYNTHETIC PREVIEW|PUBLIC DEMONSTRATION|EXAMPLE DATA/);
 assert.match(html,/href="\/experience\.css"/);
 assert.match(html,/src="\/experience\.js"/);
 assert.match(html,/data-experience-tab="reality"/);
 assert.match(html,/data-experience-tab="opportunities"/);
 assert.match(html,/data-experience-tab="commitments"/);
 assert.match(html,/data-experience-tab="execution"/);
 assert.doesNotMatch(html,/data-demo-form|data-demo-output/);
 assert.doesNotMatch(js,/api\/demo\/operating-cycle/);
 assert.match(css,/--bg:#06070a/);
 assert.match(css,/--gold:#e8b26d/);
 assert.match(css,/prefers-reduced-motion/);
 assert.doesNotMatch(html,/trusted by|customer logos|[0-9]+% revenue uplift/i);
});

test("product pages explain the real system and controlled adaptation",async()=>{
 const product=await read("product.html");
 const intelligence=await read("intelligence.html");
 const assets=await read("product-assets.html");
 const docs=await read("docs.html");
 const trust=await read("trust.html");
 assert.match(product,/deterministic engines/i);
 assert.match(product,/external customer messages/i);
 assert.match(intelligence,/controlled adaptation/i);
 assert.match(intelligence,/does not rewrite its source code/i);
 assert.match(assets,/Commitment Ledger/);
 assert.match(assets,/outcome ledger/i);
 assert.match(docs,/current controlled-preview release/i);
 assert.match(trust,/not a security certification/i);
 assert.match(trust,/tenant-isolation acceptance testing/i);
});

test("contact form posts to the real lead intake and does not ask for confidential data",async()=>{
 const html=await read("contact.html");
 const js=await read("nodus-site.js");
 assert.match(html,/id="lead-form"/);
 assert.match(html,/name="name"/);
 assert.match(html,/name="email"/);
 assert.match(html,/name="company"/);
 assert.match(html,/name="need"/);
 assert.match(html,/Do not include customer names/);
 assert.match(js,/fetch\("\/api\/leads"/);
 assert.match(js,/Enquiry received/);
});

test("commercial access remains direct and manually confirmed",async()=>{
 const html=await read("pricing.html");
 assert.match(html,/no public self-serve checkout/i);
 assert.match(html,/PayPal\.Me/);
 assert.match(html,/manual payment confirmation/i);
 assert.doesNotMatch(html,/\$99|\$299|monthly subscription tier/i);
});

test("legacy public URLs redirect to canonical NODUS pages",async()=>{
 const build=await read("scripts/build-worker.mjs");
 for(const route of ['"/trust":"trust.html"','"/architecture":"product.html"','"/agent":"intelligence.html"','"/work-products":"product-assets.html"','"/signup":"contact.html"'])assert.ok(build.includes(route),"missing route "+route);
 for(const [file,target] of [["agent.html","/intelligence-system"],["architecture.html","/product"],["system.html","/product"],["platform.html","/product"],["how-it-works.html","/product"],["pilot.html","/pricing"],["signup.html","/contact"]]){
  const html=await read(file);
  assert.ok(html.includes('content="0;url='+target+'"'),file+" canonical redirect");
 }
});

test("Cloudflare build embeds redesigned public assets and preserves workspace assets",async()=>{
 const build=await read("scripts/build-worker.mjs");
 for(const asset of ['"experience.css"','"experience.js"','"nodus-site.css"','"nodus-site.js"','"index.html"','"product.html"','"intelligence.html"','"product-assets.html"','"docs.html"','"trust.html"','"pricing.html"','"contact.html"','"workspace.html"','"workspace.js"','"workspace.css"','"access.html"','"access.js"'])assert.ok(build.includes(asset),"missing build asset "+asset);
 assert.match(build,/handleGuestRenewal/);
 assert.match(build,/api\/demo\/operating-cycle/);
});

test("public pages and referenced local assets exist",async()=>{
 for(const file of ["index.html","product.html","intelligence.html","product-assets.html","docs.html","trust.html","pricing.html","contact.html","privacy.html","terms.html","pipeline-check.html","operating-cycle.html","agent.html","architecture.html","system.html","platform.html","how-it-works.html","pilot.html","signup.html"])await access(resolve(root,file));
 for(const file of ["experience.css","experience.js","nodus-site.css","nodus-site.js","workspace.html","workspace.js","workspace.css","access.html","access.js","pipeline-check.js","operating-cycle.js","sales-engine.js","assets/nodus-logo.png.b64"])await access(resolve(root,file));
});

test("pipeline check remains browser-only and uses dark styling",async()=>{
 const html=await read("pipeline-check.html");
 const js=await read("pipeline-check.js");
 assert.match(html,/file stays on this device|customer records remain on this device/i);
 assert.match(html,/color-scheme:dark/);
 assert.match(js,/function parseCSV/);
 assert.doesNotMatch(js,/\bfetch\s*\(/);
});

test("privacy and terms pages remain clearly marked as unreviewed drafts",async()=>{
 for(const file of ["privacy.html","terms.html"]){const html=await read(file);assert.match(html,/DRAFT — NOT LEGALLY REVIEWED/);assert.match(html,/must be reviewed|must be completed|working draft/i);}
});

test("authenticated workspace retains its operating destinations",async()=>{
 const html=await read("workspace.html");
 for(const route of ["/daily-briefings","/weekly-reports","/assets","/intelligence","/feed","/commitments","/opportunities","/risks","/clients","/projects","/tasks","/memory","/insights"])assert.ok(html.includes('data-route="'+route+'"'),"missing workspace route "+route);
});

test("Cloudflare Worker build retains every customer workspace browser asset and engine",async()=>{
 const build=await read("scripts/build-worker.mjs");
 const worker=await read("_worker.js");
 const customerEngine=await read("engine/customer-sales.js");
 const centralEngine=await read("engine/central-intelligence.js");
 const customerPage=await read("customer-sales.html");
 assert.ok(build.includes('"customer-workspace-ui.js"'));
 assert.ok(build.includes('"customer-workspace.css"'));
 assert.ok(build.includes('"experience.css"'));
 assert.ok(build.includes('"experience.js"'));
 assert.match(customerPage,/src="\/customer-workspace-ui\.js"/);
 assert.match(worker,/from "\.\/engine\/customer-sales\.js"/);
 assert.match(customerEngine,/from "\.\/central-intelligence\.js"/);
 assert.match(centralEngine,/from "\.\/sales-agent\.js"/);
 assert.match(build,/for \(const \[path, content\] of Object\.entries\(assets\)\)/);
});

test("operating-cycle proof continues to use the deterministic sales engine",async()=>{
 const html=await read("operating-cycle.html");
 const js=await read("operating-cycle.js");
 assert.match(html,/Run the operating cycle/);
 assert.match(html,/VALUE UNDER REVIEW/);
 assert.match(html,/does not prove that revenue was recovered/i);
 assert.match(js,/from "\.\/sales-engine\.js"/);
 assert.match(js,/analyzeSalesPipeline/);
});


test("production monitor validates the redesigned NODUS homepage and assets",async()=>{
 const workflow=await read(".github/workflows/production-monitor.yml");
 for(const phrase of ["See the business.","Move it forward.","LIVE MICRO-WORK / NO ACCOUNT","Open the workbench","/experience.css","/experience.js","/api/public/work","data-route=\"/daily-briefings\"","NO ACCOUNT · NO CLIENT GATE","/api/public/work?monitor=","Live NODUS task","execution.persisted === false"])assert.ok(workflow.includes(phrase),"production monitor missing "+phrase);
 assert.doesNotMatch(workflow,/Your business has work that matters\.|What would you like Nodus to work on\?|Unknowns stay unknown/);
 const lines=workflow.split("\n");
 const command=lines.findIndex(line=>line.includes("node --input-type=module <<'NODE'"));
 assert.ok(command>=0,"guest POST verification script exists");
 assert.equal(lines.slice(command+1).find(line=>line.trim()==="NODE"),"          NODE","shell heredoc terminator must begin at the run-block indentation");
});


test("NODUS public micro-work is usable without client access or login",async()=>{
 const html=await read("micro-work.html");
 const js=await read("micro-work.js");
 const worker=await read("_worker.js");
 const build=await read("scripts/build-worker.mjs");
 const home=await read("index.html");
 assert.match(home,/href="\/work"/);
 assert.doesNotMatch(home,/Client access|href="\/access"|Log in|Sign in/i);
 assert.match(html,/NO ACCOUNT · NO CLIENT GATE/);
 assert.match(html,/name="task"/);
 assert.match(html,/name="input"/);
 assert.match(js,/fetch\("\/api\/public\/work"/);
 assert.match(worker,/path==="\/api\/public\/work"/);
 assert.match(worker,/persisted:false/);
 assert.match(worker,/external_actions:false/);
 assert.match(worker,/public-micro-work-global/);
 assert.match(build,/"micro-work\.html"/);
 assert.match(build,/"micro-work\.js"/);
 assert.match(build,/"micro-work\.css"/);
 assert.match(build,/"\/work":"micro-work\.html"/);
 assert.match(build,/"\/workspace":"micro-work\.html"/);
 assert.match(build,/"\/access":"micro-work\.html"/);
});

test("Cloudflare build keeps the public workbench separate from the authenticated intelligence workspace",async()=>{
 const build=await read("scripts/build-worker.mjs");
 const worker=await read("_worker.js");
 for(const route of ["/feed","/daily-briefings","/weekly-reports","/assets","/intelligence","/commitments","/opportunities","/risks","/clients","/projects","/tasks","/memory","/insights","/settings","/reports"])assert.ok(build.includes('"'+route+'":"workspace.html"'),"authenticated route must load workspace: "+route);
 assert.match(build,/"\/work":"micro-work.html"/);
 assert.match(build,/"\/workspace":"micro-work.html"/);
 assert.match(build,/"\/access":"micro-work\.html"/);
 assert.match(worker,/"\/daily-briefings":"workspace.html"/);
 assert.match(worker,/"\/weekly-reports":"workspace.html"/);
 assert.doesNotMatch(build,/"\/(daily-briefings|weekly-reports|feed|assets|intelligence)":"micro-work.html"/);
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

test("pipeline check remains browser-only and uses dark styling",async()=>{
 const html=await read("pipeline-check.html");
 const js=await read("pipeline-check.js");
 assert.match(html,/file stays on this device|customer records remain on this device/i);
 assert.match(html,/color-scheme:dark/);
 assert.match(js,/function parseCSV/);
 assert.doesNotMatch(js,/\bfetch\s*\(/);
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

