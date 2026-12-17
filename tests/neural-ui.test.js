import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");

test("Sovreth homepage provides a real no-account first-look interaction without synthetic company data",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 for(const phrase of ["Understanding business is only the beginning.","What matters is what gets done.","Evidence","Understanding","Assets","Execution","Outcomes","Customer Renewal System","Evidence before assertion","Try it with your own situation"])assert.ok(html.includes(phrase),"homepage missing "+phrase);
 assert.doesNotMatch(html,/ILLUSTRATIVE PREVIEW|ILLUSTRATIVE DATA|data-console-tab|data-signal|\/api\/demo|Aster Wholesale|synthetic run/i);
 assert.match(html,/href="\/access"/);
 assert.match(html,/href="\/contact"/);
 assert.match(html,/id="first-look"/);
});

test("Sovreth navigation and motion respect reduced-motion preferences",async()=>{
 const home=await readFile(resolve(root,"sovreth.js"),"utf8");
 const css=await readFile(resolve(root,"sovreth.css"),"utf8");
 assert.match(home,/nx-menu/);
 assert.match(home,/IntersectionObserver/);
 assert.match(home,/prefers-reduced-motion/);
 assert.match(css,/prefers-reduced-motion/);
});
