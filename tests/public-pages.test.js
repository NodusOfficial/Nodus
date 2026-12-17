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

test("homepage presents NODUS as a real intelligence and execution system",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 for(const phrase of ["BUSINESS REALITY &amp; EXECUTION INTELLIGENCE","Today","Reports","Assets","Intelligence","Evidence before assertion","Unknowns stay unknown","Human approval for consequential actions"])assert.ok(html.toLowerCase().includes(phrase.toLowerCase()),"homepage missing "+phrase);
 for(const phrase of ["ILLUSTRATIVE PREVIEW","ILLUSTRATIVE DATA","RECOMMENDED NEXT MOVE","sample pipeline","synthetic run"])assert.ok(!html.toLowerCase().includes(phrase.toLowerCase()),"homepage must not contain "+phrase);
 for(const id of ["system","feeds","method"])assert.ok(html.includes('id="'+id+'"'),"homepage missing section "+id);
 assert.match(html,/href="\/nodus-redesign\.css"/);
 assert.match(html,/src="\/nodus-redesign\.js"/);
 assert.match(html,/href="\/nodus-system\.css"/);
 assert.match(html,/src="\/nodus-system\.js"/);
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


test("public agent page leads to the real customer workspace without synthetic demonstrations",async()=>{
 const page=await readFile(resolve(root,"agent.html"),"utf8");
 const build=await readFile(resolve(root,"scripts/build-worker.mjs"),"utf8");
 assert.match(page,/id="customer-workspace"/);
 assert.match(page,/href="\/access"/);
 assert.match(page,/href="\/contact"/);
 assert.doesNotMatch(page,/live-specialist-demo|run-live-specialists|api\/demo|Aster Wholesale|Synthetic example only|live demonstration/i);
 assert.doesNotMatch(build,/"operating-cycle\.html"|"demo\.html"/);
});

test("homepage begins with a usable first-use Intelligence composer connected to the guest asset API",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 const js=await readFile(resolve(root,"nodus-redesign.js"),"utf8");
 const css=await readFile(resolve(root,"nodus-redesign.css"),"utf8");
 const build=await readFile(resolve(root,"scripts/build-worker.mjs"),"utf8");
 for(const phrase of ["Your business has work that matters.","Give it an intelligence that helps get it done.","What would you like Nodus to work on?","Attach files","Add business context","Use Nodus"])assert.ok(html.includes(phrase),"homepage missing "+phrase);
 assert.match(html,/id="nodus-guest-form"/);
 assert.match(html,/id="nodus-files"[^>]*accept="\.csv,\.txt,\.md/);
 assert.match(js,/fetch\("\/api\/guest\/renewal"/);
 assert.match(js,/asset\.interpretation/);
 assert.match(js,/localAttachments/);
 assert.match(js,/No customer account or private integration was accessed/);
 assert.match(js,/session expires after two hours/);
 assert.match(js,/Export draft/);
 assert.match(js,/URL\.createObjectURL/);
 assert.match(css,/\.intelligence-composer/);
 assert.match(css,/\.guest-result/);
 assert.match(build,/handleGuestRenewal/);
 assert.match(build,/api\/guest\/renewal/);
 for(const view of ["Today","Reports","Assets","Operations","Activity","Intelligence"])assert.ok(html.includes("<h3>"+view+"</h3>"),"missing product view "+view);
 assert.doesNotMatch(html,/href="\/access"[^>]*>Enter NODUS/);
});

test("authenticated workspace exposes the six primary operating destinations",async()=>{
 const html=await readFile(resolve(root,"workspace.html"),"utf8");
 const expected=[["Today","/daily-briefings"],["Assets","/assets"],["Operations","/tasks"],["Reports","/weekly-reports"],["Activity","/feed"],["Intelligence","/intelligence"]];
 for(const [label,path] of expected)assert.ok(html.includes('href="'+path+'" data-route="'+path+'">'+label+'</a>'),"missing workspace destination "+label);
});

test("public product cards link to their real workspace destinations",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 for(const [label,path] of [["Today","/daily-briefings"],["Reports","/weekly-reports"],["Assets","/assets"],["Operations","/tasks"],["Activity","/feed"],["Intelligence","/intelligence"]]){
  const card=html.slice(html.indexOf("<h3>"+label+"</h3>"));
  assert.ok(card.includes('href="'+path+'"'),label+" does not link to its workspace route");
 }
});
