import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const publicPages=["index.html","operating-cycle.html","agent.html","architecture.html","assessment.html","trust.html","privacy.html","terms.html","system.html","pipeline-check.html","platform.html","pilot.html","contact.html","billing.html","insights/pipeline-hygiene.html","customer.html","customer-sales.html","customers.html","desktop-download.html","status.html"];

test("Sovreth public pages use the shared editorial design system",async()=>{
 for(const file of ["product.html","intelligence.html","product-assets.html","how-it-works.html","trust.html","privacy.html","terms.html","pricing.html","docs.html","signup.html","contact.html","status.html"]){
  const html=await readFile(resolve(root,file),"utf8");
  assert.ok(html.includes("<title>")&&html.includes("</title>"),file+" title");
  assert.ok(html.includes('href="/sovreth.css"'),file+" shared stylesheet");
  assert.ok(html.includes('href="/sovreth-pages.css"'),file+" page stylesheet");
  assert.ok(html.includes("assets/nodus-mark.svg"),file+" brand mark");
  assert.ok(html.includes("data-menu"),file+" responsive navigation");
 }
 const billing=await readFile(resolve(root,"billing.html"),"utf8");
 assert.match(billing,/color-scheme:dark/);
 const css=await readFile(resolve(root,"site.css"),"utf8");
 assert.match(css,/color-scheme:dark/);
 assert.match(css,/backdrop-filter:blur/);
 assert.match(css,/prefers-reduced-motion/);
 assert.doesNotMatch(css,/color-scheme:light/);
});

test("Sovreth homepage presents evidence-led operational intelligence",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 for(const phrase of ["Understanding business is only the beginning.","What matters is what gets done.","Fragmented context","Disconnected execution","Unverified understanding","Evidence","Assets","Execution","Outcomes","Customer Renewal System"])assert.ok(html.toLowerCase().includes(phrase.toLowerCase()),"homepage missing "+phrase);
 for(const phrase of ["ILLUSTRATIVE PREVIEW","ILLUSTRATIVE DATA","RECOMMENDED NEXT MOVE","sample pipeline","synthetic run","Aster Wholesale"])assert.ok(!html.toLowerCase().includes(phrase.toLowerCase()),"homepage must not contain "+phrase);
 assert.ok(html.includes('id="first-look"'));
 assert.ok(html.includes('href="/sovreth.css"'));
 assert.ok(html.includes('src="/sovreth.js"'));
 assert.ok(html.includes("assets/nodus-mark.svg"));
});

test("contact form posts to the real lead intake and avoids confidential data",async()=>{
 const html=await readFile(resolve(root,"contact.html"),"utf8");
 const js=await readFile(resolve(root,"sovreth.js"),"utf8");
 assert.ok(html.includes('id="lead-form"'));
 assert.ok(html.includes('name="name"'));
 assert.ok(html.includes('name="email"'));
 assert.ok(html.includes('name="need"'));
 assert.ok(html.includes('data-endpoint="/api/leads"'));
 assert.ok(html.includes("Do not submit passwords, payment credentials"));
 assert.ok(js.includes('fetch("/api/leads"'));
});

test("Sovreth design assets and status page are included in the Cloudflare Worker build",async()=>{
 const build=await readFile(resolve(root,"scripts/build-worker.mjs"),"utf8");
 for(const asset of ['"sovreth.css"','"sovreth-pages.css"','"sovreth.js"','"status.html"'])assert.ok(build.includes(asset),"build missing "+asset);
 for(const file of ["index.html","product.html","intelligence.html","product-assets.html","how-it-works.html","trust.html","privacy.html","terms.html","pricing.html","docs.html","signup.html","contact.html","status.html"]){
  const html=await readFile(resolve(root,file),"utf8");
  assert.ok(html.includes('href="/sovreth.css"'),file+" shared stylesheet");
  assert.ok(html.includes('src="/sovreth.js"'),file+" shared controller");
 }
});

test("public pages and referenced local assets exist",async()=>{
 for(const file of publicPages)await access(resolve(root,file));
 for(const file of ["site.css","site.js","operating-cycle.js","nodus-home.css","nodus-home.js","pipeline-check.js","nodus-mark.svg","nodus-lockup.svg","customer-workspace.css","customer-workspace-ui.js","sales-engine.js","sovreth.css","sovreth-pages.css","sovreth.js"])await access(resolve(root,file));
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
