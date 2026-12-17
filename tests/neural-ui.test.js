import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");

test("Sovreth homepage exposes a real first-work interaction without a fake demonstration",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 for(const phrase of ["OPERATIONAL INTELLIGENCE","evidence-linked operational work","Intelligence","Evidence before assertion","Outcomes with a record","No account required"])assert.ok(html.includes(phrase),"homepage missing "+phrase);
 assert.doesNotMatch(html,/ILLUSTRATIVE PREVIEW|ILLUSTRATIVE DATA|data-console-tab|data-signal|\/api\/demo|synthetic/i);
 assert.match(html,/href="\/access"/);
 assert.match(html,/href="\/contact"/);
});

test("homepage navigation and motion respect reduced-motion preferences",async()=>{
 const home=await readFile(resolve(root,"sovreth.js"),"utf8");
 const css=await readFile(resolve(root,"sovreth.css"),"utf8");
 assert.match(home,/menu-toggle/);
 assert.match(home,/IntersectionObserver/);
 assert.match(home,/prefers-reduced-motion/);
 assert.match(css,/prefers-reduced-motion/);
});
