import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");

test("NODUS homepage exposes real operating feeds without a demonstration UI",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 for(const phrase of ["BUSINESS REALITY &amp; EXECUTION INTELLIGENCE","Today","Reports","Assets","Operations","Activity","Intelligence","Evidence before assertion","verified outcomes"])assert.ok(html.includes(phrase),"homepage missing "+phrase);
 assert.doesNotMatch(html,/ILLUSTRATIVE PREVIEW|ILLUSTRATIVE DATA|data-console-tab|data-signal|\/api\/demo|synthetic/i);
 assert.match(html,/href="\/access"/);
 assert.match(html,/href="\/contact"/);
});

test("homepage navigation and motion respect reduced-motion preferences",async()=>{
 const home=await readFile(resolve(root,"nodus-redesign.js"),"utf8");
 const css=await readFile(resolve(root,"nodus-redesign.css"),"utf8");
 assert.match(home,/mobile-toggle/);
 assert.match(home,/IntersectionObserver/);
 assert.match(home,/prefers-reduced-motion/);
 assert.match(css,/prefers-reduced-motion/);
});
