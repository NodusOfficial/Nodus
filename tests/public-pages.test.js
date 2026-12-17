import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const publicPages=["index.html","operating-cycle.html","agent.html","architecture.html","assessment.html","trust.html","privacy.html","terms.html","system.html","pipeline-check.html","platform.html","pilot.html","contact.html","billing.html","insights/pipeline-hygiene.html","customer.html","customer-sales.html","customers.html","desktop-download.html"];

test("legacy public routes remain present while the new public design layer is built",async()=>{
 for(const file of ["agent.html","architecture.html","assessment.html","trust.html","privacy.html","terms.html","system.html","pilot.html","insights/pipeline-hygiene.html"]){
  const html=await readFile(resolve(root,file),"utf8");
  assert.match(html,/<title>[^<]+<\/title>/,file+" title");
  assert.match(html,/href="\/site\.css"/,file+" existing stylesheet");
  assert.match(html,/\/(?:assets\/)?nodus-mark\.svg/,file+" existing mark until build-time brand transform");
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

test("Sovreth homepage presents the operating system and real workspace surfaces",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 for(const phrase of ["BUSINESS REALITY &amp; EXECUTION SYSTEM","Daily Briefings","Weekly Reports","Generated Assets","Intelligence","Evidence before assertion","Execution with oversight","Outcomes with a record","Business reality,"])assert.ok(html.toLowerCase().includes(phrase.toLowerCase()),"homepage missing "+phrase);
 for(const phrase of ["ILLUSTRATIVE PREVIEW","ILLUSTRATIVE DATA","RECOMMENDED NEXT MOVE","sample pipeline","synthetic run","data-console-tab","/api/demo"])assert.ok(!html.toLowerCase().includes(phrase.toLowerCase()),"homepage must not contain "+phrase);
 for(const id of ["system","feeds","method"])assert.ok(html.includes('id="'+id+'"'),"homepage missing section "+id);
 assert.match(html,/href="\/sovreth-site\.css"/);
 assert.match(html,/what changed, what matters and what comes next/i);
 const assets=await readFile(resolve(root,"product-assets.html"),"utf8");
 assert.match(assets,/COMMITMENT LEDGER/);
 assert.match(assets,/provenance/);
 assert.match(html,/src="\/sovreth-site\.js"/);
 assert.match(html,/SOVRETH/);
 assert.match(html,/NOT LIVE CUSTOMER DATA/);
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

test("Sovreth engagement page uses the shared navigation without invented contact details",async()=>{
 const html=await readFile(resolve(root,"contact.html"),"utf8");
 assert.match(html,/class="sv-topbar"/);
 assert.match(html,/data-sv-menu/);
 assert.match(html,/data-sv-mobile/);
 assert.match(html,/class="sv-footer"/);
 assert.match(html,/Discuss an engagement/);
 assert.doesNotMatch(html,/hello@nodus\.ai|NODUS \/ COMMERCIAL ENQUIRIES/i);
});

test("homepage uses a traceable operating ledger rather than a decorative AI orb",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 const css=await readFile(resolve(root,"sovreth-site.css"),"utf8");
 assert.match(html,/THE OPERATING RECORD/);
 assert.match(html,/Signals &amp; records/);
 assert.match(html,/Evidence &amp; context/);
 assert.match(html,/Decisions &amp; work/);
 assert.match(html,/Outcomes &amp; history/);
 assert.match(css,/\.sv-ledger-row/);
 assert.match(css,/\.sv-map-card/);
 assert.match(css,/prefers-reduced-motion/);
});

test("Cloudflare build injects the Sovreth system across public pages and workspace",async()=>{
 const build=await readFile(resolve(root,"scripts/build-worker.mjs"),"utf8");
 const workspace=await readFile(resolve(root,"workspace.html"),"utf8");
 assert.match(build,/"sovreth-site\.css"/);
 assert.match(build,/"sovreth-site\.js"/);
 assert.match(build,/"sovreth-app\.css"/);
 assert.match(build,/"sovreth-mark\.svg"/);
 assert.match(build,/const publicPages = \[/);
 assert.match(build,/function addBodyClass/);
 assert.match(build,/\/trust/);
 assert.match(build,/\/contact/);
 assert.match(workspace,/href="\/sovreth-app\.css"/);
 assert.match(workspace,/class="sovreth-app"/);
 assert.match(workspace,/SOVRETH/);
});

test("public pages and referenced local assets exist",async()=>{
 for(const file of publicPages)await access(resolve(root,file));
 for(const file of ["site.css","site.js","operating-cycle.js","nodus-home.css","nodus-home.js","pipeline-check.js","nodus-mark.svg","nodus-lockup.svg","customer-workspace.css","customer-workspace-ui.js","sales-engine.js","sovreth-site.css","sovreth-site.js","sovreth-app.css","sovreth-mark.svg"])await access(resolve(root,file));
});

test("product pages disclose the implemented operating boundary and remove the synthetic public demo",async()=>{
 const agent=await readFile(resolve(root,"agent.html"),"utf8");
 const trust=await readFile(resolve(root,"trust.html"),"utf8");
 const intelligence=await readFile(resolve(root,"intelligence.html"),"utf8");
 assert.match(agent,/internal tasks/i);
 assert.match(agent,/does not send emails/i);
 assert.match(trust,/does not claim a security certification/i);
 assert.match(trust,/tenant-isolation acceptance tests/i);
 assert.doesNotMatch(intelligence,/public demonstration runs against synthetic sample records|live demonstration/i);
 assert.match(intelligence,/No public sample environment is presented as live customer intelligence/i);
});

test("commercial access remains direct and private",async()=>{
 const html=await readFile(resolve(root,"billing.html"),"utf8");
 const workspace=await readFile(resolve(root,"workspace.js"),"utf8");
 assert.match(html,/no public subscription tiers/i);
 assert.match(html,/payment is independently confirmed/i);
 assert.doesNotMatch(html,/PayPal|NODUSAICDT|USD 299/i);
 assert.match(workspace,/manually through the agreed PayPal\.Me channel/i);
 assert.doesNotMatch(workspace,/Starter · \$99|Growth · \$299|data-checkout/);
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
