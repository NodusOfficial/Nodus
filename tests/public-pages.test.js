import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const publicPages=["index.html","operating-cycle.html","agent.html","architecture.html","assessment.html","trust.html","privacy.html","terms.html","system.html","pipeline-check.html","platform.html","pilot.html","contact.html","billing.html","insights/pipeline-hygiene.html","customer.html","customer-sales.html","customers.html","desktop-download.html"];

test("new public experience uses one coherent dark design system",async()=>{
 for(const file of ["agent.html","architecture.html","assessment.html","trust.html","privacy.html","terms.html","system.html","contact.html","pilot.html","billing.html","insights/pipeline-hygiene.html"]){
  const html=await readFile(resolve(root,file),"utf8");
  assert.match(html,/<title>[^<]+<\/title>/,file+" title");
  assert.match(html,/href="\/site\.css"/,file+" shared design system");
  assert.match(html,/href="\/nodus-mark\.svg"/,file+" official mark");
  assert.match(html,/data-menu/,file+" responsive navigation");
 }
 const css=await readFile(resolve(root,"site.css"),"utf8");
 assert.match(css,/color-scheme:dark/);
 assert.match(css,/backdrop-filter:blur/);
 assert.match(css,/prefers-reduced-motion/);
 assert.doesNotMatch(css,/color-scheme:light/);
});

test("homepage presents the six-part NODUS platform with explicit product boundaries",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 for(const phrase of ["Autonomous business operations intelligence","NODUS Intelligence","Revenue Intelligence","Execution Engine","Customer Intelligence","Business Intelligence","Continuous Operations","SYNTHETIC DATA","CONTROLLED PREVIEW","External communications, CRM writes and autonomous external execution are not currently enabled","Scope a recurring engagement","Assess your pipeline"])assert.ok(html.toLowerCase().includes(phrase.toLowerCase()),"homepage missing "+phrase);
 for(const id of ["platform","operating-loop","product","trust"])assert.ok(html.includes('id="'+id+'"'),"homepage missing section "+id);
 assert.match(html,/data-view=/);
 assert.match(html,/data-panel=/);
 assert.match(html,/href="\/nodus-home\.css"/);
 assert.match(html,/src="\/nodus-home\.js"/);
});

test("contact form posts to the real lead intake and does not ask for confidential data",async()=>{
 const html=await readFile(resolve(root,"contact.html"),"utf8");
 const js=await readFile(resolve(root,"site.js"),"utf8");
 assert.match(html,/data-enquiry-form/);
 assert.match(html,/name="name"/);
 assert.match(html,/name="email"/);
 assert.match(html,/name="need"/);
 assert.match(html,/\/api\/leads/);
 assert.match(html,/Do not include customer names/);
});

test("public pages and referenced local assets exist",async()=>{
 for(const file of publicPages)await access(resolve(root,file));
 for(const file of ["site.css","site.js","operating-cycle.js","nodus-home.css","nodus-home.js","pipeline-check.js","nodus-mark.svg","nodus-lockup.svg","customer-workspace.css","engine/sales-agent.js"])await access(resolve(root,file));
});

test("product pages disclose the implemented operating boundary",async()=>{
 const agent=await readFile(resolve(root,"agent.html"),"utf8");
 const trust=await readFile(resolve(root,"trust.html"),"utf8");
 assert.match(agent,/internal follow-up tasks/i);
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

test("Cloudflare Worker build embeds the new site and customer workspace assets",async()=>{
 const build=await readFile(resolve(root,"scripts/build-worker.mjs"),"utf8");
 for(const asset of ["index.html","agent.html","contact.html","operating-cycle.html","operating-cycle.js","engine/sales-agent.js","site.css","site.js","pipeline-check.html","pipeline-check.js","operating-cycle.html","operating-cycle.js","engine/sales-agent.js","customer.html","customer-sales.html","customer-workspace.css","nodus-mark.svg"])assert.ok(build.includes('"'+asset+'"'),"Worker manifest missing "+asset);
});

test("operating-cycle proof invokes the same deterministic engine as the customer product",async()=>{
 const html=await readFile(resolve(root,"operating-cycle.html"),"utf8");
 const js=await readFile(resolve(root,"operating-cycle.js"),"utf8");
 assert.match(html,/Run the operating cycle/);
 assert.match(html,/VALUE UNDER REVIEW/);
 assert.match(html,/does not prove that revenue was recovered/i);
 assert.match(js,/from "\.\/engine\/sales-agent\.js"/);
 assert.match(js,/analyzeSalesPipeline/);
});
