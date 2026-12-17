import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");

test("NODUS homepage explains the current product without overstating autonomy",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 for(const phrase of ["REVENUE OPERATIONS INTELLIGENCE","Revenue moves","Signals &amp; evidence","Priorities &amp; risks","Work &amp; deliverables","Pipeline diagnostics","Opportunity strategy","Sales enablement","Revenue review","CURRENT RELEASE","NOT YET ENABLED","Continuous external-web research and source ingestion","/pipeline-check.html","/customer.html"])assert.ok(html.toLowerCase().includes(phrase.toLowerCase()),"homepage missing "+phrase);
 for(const phrase of ["guaranteed revenue","fully autonomous sales manager","continuous internet learning is live","verified customer outcomes"])assert.ok(!html.toLowerCase().includes(phrase.toLowerCase()),"homepage must not claim "+phrase);
 for(const phrase of ["synthetic customer","sample pipeline","fake customer","illustrative data"])assert.ok(!html.toLowerCase().includes(phrase.toLowerCase()),"homepage must not contain "+phrase);
 assert.match(html,/href="\/nodus-redesign\.css"/);
 assert.match(html,/src="\/nodus-redesign\.js"/);
 assert.match(html,/assets\/nodus-logo\.png/);
});

test("product exploration tabs are accessible and motion respects reduced-motion",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 const js=await readFile(resolve(root,"nodus-redesign.js"),"utf8");
 const css=await readFile(resolve(root,"nodus-redesign.css"),"utf8");
 assert.match(html,/role="tablist"/);
 assert.match(html,/aria-selected="true"/);
 assert.match(html,/role="tabpanel"/);
 assert.match(js,/ArrowDown/);
 assert.match(js,/IntersectionObserver/);
 assert.match(js,/prefers-reduced-motion/);
 assert.match(css,/prefers-reduced-motion/);
 assert.match(css,/\.platform-tab\.is-active/);
});
