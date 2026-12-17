import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");

test("Sovreth homepage explains the operating system without a synthetic demo",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 for(const phrase of ["BUSINESS REALITY &amp; EXECUTION SYSTEM","Daily Briefings","Weekly Reports","Generated Assets","Intelligence","Evidence before assertion","verified outcomes"])assert.ok(html.includes(phrase),"homepage missing "+phrase);
 assert.doesNotMatch(html,/ILLUSTRATIVE PREVIEW|ILLUSTRATIVE DATA|data-console-tab|data-signal|\/api\/demo|synthetic run/i);
 assert.match(html,/href="\/access"/);
 assert.match(html,/href="\/contact"/);
});

test("Sovreth navigation and motion respect reduced-motion preferences",async()=>{
 const home=await readFile(resolve(root,"sovreth-site.js"),"utf8");
 const css=await readFile(resolve(root,"sovreth-site.css"),"utf8");
 assert.match(home,/data-sv-menu/);
 assert.match(home,/IntersectionObserver/);
 assert.match(home,/prefers-reduced-motion/);
 assert.match(css,/prefers-reduced-motion/);
});
