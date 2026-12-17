import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");

test("NODUS homepage demonstrates the Commitment Ledger and live synthetic operating cycle",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 const js=await readFile(resolve(root,"nodus-site.js"),"utf8");
 for(const phrase of ["Keep every commitment","Commitment Ledger","ILLUSTRATIVE RECORDS","LIVE SERVICE · SYNTHETIC INPUTS ONLY","Evidence before assertion","Human-controlled execution"])assert.ok(html.toLowerCase().includes(phrase.toLowerCase()),"homepage missing "+phrase);
 assert.match(html,/data-ledger-filter/);
 assert.match(html,/data-ledger-row/);
 assert.match(html,/data-demo-form/);
 assert.match(js,/fetch\("\/api\/demo\/operating-cycle"/);
 assert.match(js,/fetch\("\/api\/leads"/);
 assert.doesNotMatch(html,/fake customer testimonial|trusted by 10m|[0-9]+% revenue uplift/i);
});

test("homepage navigation and motion respect reduced-motion preferences",async()=>{
 const js=await readFile(resolve(root,"nodus-site.js"),"utf8");
 const css=await readFile(resolve(root,"nodus-site.css"),"utf8");
 assert.match(js,/data-mobile-toggle/);
 assert.match(js,/IntersectionObserver/);
 assert.match(js,/prefers-reduced-motion/);
 assert.match(css,/prefers-reduced-motion/);
 assert.match(css,/\.ledger-window/);
});
