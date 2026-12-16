import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const publicPages=["index.html","operating-cycle.html","agent.html","architecture.html","assessment.html","trust.html","privacy.html","terms.html","system.html","pipeline-check.html","platform.html","pilot.html","contact.html","billing.html","insights/pipeline-hygiene.html","customer.html","customer-sales.html","customers.html","desktop-download.html"];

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

test("homepage presents the focused NODUS B2B agency pipeline-review offer",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 for(const phrase of ["Pipeline Intelligence for B2B Agencies","NODUS","ILLUSTRATIVE PREVIEW","ILLUSTRATIVE DATA","RECOMMENDED NEXT MOVE","Pipeline records","Source-linked findings","No CRM replacement","Human authority remains explicit","Customer-facing message generation and outbound communication are disabled"])assert.ok(html.toLowerCase().includes(phrase.toLowerCase()),"homepage missing "+phrase);
 for(const phrase of ["B2B agencies","founder-led","stalled opportunities","overdue follow-ups","Employee accounts, individual assignment and notifications are not implemented."])assert.ok(html.toLowerCase().includes(phrase.toLowerCase()),"homepage missing "+phrase);
 for(const id of ["agent","capabilities","how-it-works","access"])assert.ok(html.includes('id="'+id+'"'),"homepage missing section "+id);
 assert.match(html,/data-console-tab=/);
 assert.match(html,/data-feature=/);
 assert.match(html,/href="\/nodus-home\.css"/);
 assert.match(html,/src="\/nodus-home\.js"/);
 assert.match(html,/assets\/nodus-logo\.png/);
 assert.match(html,/href="\/pipeline-check\.html"/);
 assert.match(html,/href="\/contact\.html"/);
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
 const pages=["index.html","contact.html","agent.html","architecture.html","trust.html","pipeline-check.html","assessment.html","pilot.html","system.html","privacy.html","terms.html","billing.html","billing-cancel.html","billing-return.html","customer.html","customer-sales.html","customers.html","operating-cycle.html","desktop-download.html","insights/pipeline-hygiene.html","sales.html"];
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


test("public agent page exposes a live synthetic NODUS operating demonstration",async()=>{
 const page=await readFile(resolve(root,"agent.html"),"utf8");
 const worker=await readFile(resolve(root,"_worker.js"),"utf8");
 assert.match(page,/id="live-specialist-demo"/);
 assert.match(page,/id="run-live-specialists"/);
 assert.match(page,/\/api\/demo\/operating-cycle/);
 assert.match(page,/Synthetic example only/);
 assert.match(worker,/path==="\/api\/demo\/specialists"/);
 assert.match(worker,/demoObjective/);
 assert.match(worker,/objective:demoObjective/);
 assert.match(worker,/public-specialist-demo/);
 assert.match(worker,/public-specialist-demo-global/);
 assert.match(worker,/global-demo-budget/);
 assert.match(worker,/Aster Wholesale/);
 const specialists=await readFile(resolve(root,"engine/specialist-agents.js"),"utf8");
 assert.match(specialists,/Customer-facing messages and external actions were not generated or executed/);
});
