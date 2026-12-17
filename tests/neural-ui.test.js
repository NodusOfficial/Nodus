import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");

test("NODUS homepage exposes the real public workbench instead of a synthetic dashboard",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 const js=await readFile(resolve(root,"experience.js"),"utf8");
 const microWork=await readFile(resolve(root,"micro-work.js"),"utf8");
 for(const phrase of ["See the business.","Move it forward.","BUSINESS REALITY &amp; EXECUTION SYSTEM","LIVE MICRO-WORK / NO ACCOUNT","Open the workbench"])assert.ok(html.includes(phrase),"homepage missing "+phrase);
 assert.match(html,/href="\/work"/);
 assert.doesNotMatch(html,/PREVIEW ENVIRONMENT|SYNTHETIC PREVIEW|PUBLIC DEMONSTRATION|EXAMPLE DATA/);
 assert.match(html,/data-experience-tab/);
 assert.doesNotMatch(html,/data-demo-form|data-demo-output/);
 assert.doesNotMatch(js,/api\/demo\/operating-cycle/);
 assert.match(microWork,/fetch\("\/api\/public\/work"/);
 assert.doesNotMatch(html,/fake customer testimonial|trusted by 10m|[0-9]+% revenue uplift/i);
});

test("homepage navigation and motion respect reduced-motion preferences",async()=>{
 const js=await readFile(resolve(root,"experience.js"),"utf8");
 const css=await readFile(resolve(root,"experience.css"),"utf8");
 assert.match(js,/data-mobile-toggle/);
 assert.match(js,/IntersectionObserver/);
 assert.match(js,/prefers-reduced-motion/);
 assert.match(css,/prefers-reduced-motion/);
 assert.match(css,/\.product-frame/);
});
