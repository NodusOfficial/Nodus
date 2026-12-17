import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");

test("NODUS homepage presents a business intelligence workspace and live synthetic operating cycle",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 const js=await readFile(resolve(root,"experience.js"),"utf8");
 for(const phrase of ["See the business.","Move it forward.","BUSINESS REALITY &amp; EXECUTION SYSTEM","A BUSINESS VIEW, NOT A CHAT WINDOW.","PUBLIC DEMONSTRATION · SYNTHETIC INPUTS"])assert.ok(html.includes(phrase),"homepage missing "+phrase);
 assert.match(html,/data-experience-tab/);
 assert.match(html,/data-demo-form/);
 assert.match(js,/fetch\("\/api\/demo\/operating-cycle"/);
 assert.match(js,/completed_workstreams/);
 assert.match(js,/failed_workstreams/);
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
