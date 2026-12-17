import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const publicPages=["index.html","auth-callback.html","pricing.html","signup.html","operating-cycle.html","agent.html","architecture.html","assessment.html","trust.html","privacy.html","terms.html","system.html","pipeline-check.html","platform.html","pilot.html","contact.html","billing.html","insights/pipeline-hygiene.html","customer.html","customer-sales.html","customers.html","desktop-download.html"];

test("public editorial pages use the shared dark design system",async()=>{
 for(const file of ["agent.html","architecture.html","assessment.html","trust.html","privacy.html","terms.html","system.html","pilot.html","insights/pipeline-hygiene.html"]){
  const html=await readFile(resolve(root,file),"utf8");
  assert.match(html,/<title>[^<]+<\/title>/,file+" title");
  assert.match(html,/href="\/site\.css"/,file+" shared stylesheet");
  assert.match(html,/\/(?:assets\/)?nodus-mark\.svg/,file+" official mark");
  assert.match(html,/data-menu/,file+" responsive navigation");
 }
 const contact=await readFile(resolve(root,"contact.html"),"utf8");
 assert.match(contact,/href="\/nodus-home\.css"/);
 assert.match(contact,/href="\/nodus-spicrawl\.css"/);
 const billing=await readFile(resolve(root,"billing.html"),"utf8");
 assert.match(billing,/color-scheme:dark/);
 const css=await readFile(resolve(root,"site.css"),"utf8");
 assert.match(css,/color-scheme:dark/);
 assert.match(css,/backdrop-filter:blur/);
 assert.match(css,/prefers-reduced-motion/);
 assert.doesNotMatch(css,/color-scheme:light/);
});

test("homepage presents the current NODUS product with accurate capability boundaries",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 for(const phrase of ["REVENUE OPERATIONS INTELLIGENCE","Pipeline diagnostics","Opportunity strategy","Sales enablement","Revenue review","CURRENT RELEASE","NOT YET ENABLED","Evidence-linked priorities","Human-controlled execution"])assert.ok(html.toLowerCase().includes(phrase.toLowerCase()),"homepage missing "+phrase);
 for(const phrase of ["guaranteed revenue","continuous public-web ingestion is enabled","fully autonomous sales manager","synthetic customer"])assert.ok(!html.toLowerCase().includes(phrase.toLowerCase()),"homepage must not claim "+phrase);
 for(const id of ["platform","intelligence","method"])assert.ok(html.includes('id="'+id+'"'),"homepage missing section "+id);
 assert.match(html,/href="\/nodus-redesign\.css"/);
 assert.match(html,/src="\/nodus-redesign\.js"/);
 assert.doesNotMatch(html,/href="\/nodus-system\.css"/);
 assert.doesNotMatch(html,/src="\/nodus-system\.js"/);
 assert.match(html,/assets\/nodus-logo\.png/);
});
test("contact form posts to the real lead intake and does not ask for confidential data",async()=>{
 const html=await readFile(resolve(root,"contact.html"),"utf8");
 assert.match(html,/id="lead-form"/);
 assert.match(html,/name="name"/);
 assert.match(html,/name="email"/);
 assert.match(html,/name="need"/);
 assert.match(html,/\/api\/leads/);
 assert.match(html,/Do not include customer names/);
 assert.match(html,/fetch\('\/api\/leads'/);
});

test("shared NODUS design assets are included in the Cloudflare Worker build",async()=>{
 const build=await readFile(resolve(root,"scripts/build-worker.mjs"),"utf8");
 const pages=["contact.html","agent.html","architecture.html","trust.html","pipeline-check.html","assessment.html","pilot.html","system.html","privacy.html","terms.html","billing.html","billing-cancel.html","billing-return.html","customer.html","customer-sales.html","customers.html","operating-cycle.html","desktop-download.html","insights/pipeline-hygiene.html","sales.html"];
 assert.match(build,/"nodus-system\.css"/);
 assert.match(build,/"nodus-system\.js"/);
 for(const file of pages){
  const html=await readFile(resolve(root,file),"utf8");
  assert.ok(html.includes('href="/nodus-system.css"'),file+" shared stylesheet");
  assert.ok(html.includes('src="/nodus-system.js"'),file+" shared controller");
 }
});

test("public pages and referenced local assets exist",async()=>{
 for(const file of publicPages)await access(resolve(root,file));
 for(const file of ["site.css","site.js","operating-cycle.js","nodus-home.css","nodus-home.js","pipeline-check.js","nodus-mark.svg","nodus-lockup.svg","customer-workspace.css","customer-workspace-ui.js","sales-engine.js"])await access(resolve(root,file));
});

test("product pages disclose the implemented operating boundary",async()=>{
 const agent=await readFile(resolve(root,"agent.html"),"utf8");
 const trust=await readFile(resolve(root,"trust.html"),"utf8");
 assert.match(agent,/internal tasks/i);
 assert.match(agent,/does not send emails/i);
 assert.match(trust,/does not claim a security certification/i);
 assert.match(trust,/tenant-isolation acceptance tests/i);
});

test("commercial access remains direct and private",async()=>{
 const html=await readFile(resolve(root,"billing.html"),"utf8");
 assert.match(html,/no public subscription tiers/i);
 assert.match(html,/payment is independently confirmed/i);
 assert.doesNotMatch(html,/PayPal|NODUSAICDT|USD 299/i);
});

test("pipeline check remains browser-only and uses dark styling",async()=>{
 const html=await readFile(resolve(root,"pipeline-check.html"),"utf8");
 const js=await readFile(resolve(root,"pipeline-check.js"),"utf8");
 assert.match(html,/file stays on this device|customer records remain on this device/i);
 assert.match(html,/color-scheme:dark/);
 assert.match(js,/function parseCSV/);
 assert.doesNotMatch(js,/\bfetch\s*\(/);
});

test("Cloudflare Worker build embeds every customer workspace browser asset",async()=>{
 const build=await readFile(resolve(root,"scripts/build-worker.mjs"),"utf8");
 const worker=await readFile(resolve(root,"_worker.js"),"utf8");
 const customerEngine=await readFile(resolve(root,"engine/customer-sales.js"),"utf8");
 const centralEngine=await readFile(resolve(root,"engine/central-intelligence.js"),"utf8");
 const customerPage=await readFile(resolve(root,"customer-sales.html"),"utf8");
 assert.ok(build.includes('"customer-workspace-ui.js"'));
 assert.ok(build.includes('"customer-workspace.css"'));
 assert.ok(build.includes('"nodus-system.css"'));
 assert.ok(build.includes('"nodus-system.js"'));
 assert.match(customerPage,/src="\/customer-workspace-ui\.js"/);
 assert.match(worker,/from "\.\/engine\/customer-sales\.js"/);
 assert.match(customerEngine,/from "\.\/central-intelligence\.js"/);
 assert.match(centralEngine,/from "\.\/sales-agent\.js"/);
 assert.match(build,/for \(const \[path, content\] of Object\.entries\(assets\)\)/);
});

test("operating-cycle proof invokes the same deterministic engine as the customer product",async()=>{
 const html=await readFile(resolve(root,"operating-cycle.html"),"utf8");
 const js=await readFile(resolve(root,"operating-cycle.js"),"utf8");
 assert.match(html,/Run the operating cycle/);
 assert.match(html,/VALUE UNDER REVIEW/);
 assert.match(html,/does not prove that revenue was recovered/i);
 assert.match(js,/from "\.\/sales-engine\.js"/);
 assert.match(js,/analyzeSalesPipeline/);
});


test("privacy and terms pages remain clearly marked as unreviewed drafts",async()=>{
 const privacy=await readFile(resolve(root,"privacy.html"),"utf8");
 const terms=await readFile(resolve(root,"terms.html"),"utf8");
 for(const [name,html] of [["privacy",privacy],["terms",terms]]){
  assert.match(html,/DRAFT — NOT LEGALLY REVIEWED/,name+" draft disclosure");
  assert.match(html,/must be reviewed|must be completed|working draft/i,name+" review requirement");
 }
});


test("public agent page leads to the real customer workspace without synthetic demonstrations",async()=>{
 const page=await readFile(resolve(root,"agent.html"),"utf8");
 const build=await readFile(resolve(root,"scripts/build-worker.mjs"),"utf8");
 assert.match(page,/id="customer-workspace"/);
 assert.match(page,/href="\/access"/);
 assert.match(page,/href="\/contact"/);
 assert.doesNotMatch(page,/live-specialist-demo|run-live-specialists|api\/demo|Aster Wholesale|Synthetic example only|live demonstration/i);
 assert.doesNotMatch(build,/"operating-cycle\.html"|"demo\.html"/);
});


test("NODUS public access model separates free workspace use from paid recurring delivery",async()=>{
 const pricing=await readFile(resolve(root,"pricing.html"),"utf8");
 const signup=await readFile(resolve(root,"signup.html"),"utf8");
 const access=await readFile(resolve(root,"access.html"),"utf8");
 assert.match(pricing,/core NODUS workspace is available without payment/i);
 assert.match(pricing,/recurring business briefings/i);
 assert.match(pricing,/generated operational assets/i);
 assert.match(signup,/Your workspace is free/i);
 assert.match(access,/No payment is required for core product use/i);
});
