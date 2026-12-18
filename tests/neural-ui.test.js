import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");

test("the NODUS homepage introduces the product and the workbench remains independently usable",async()=>{
 const home=await readFile(resolve(root,"index.html"),"utf8");
 const html=await readFile(resolve(root,"micro-work.html"),"utf8");
 const js=await readFile(resolve(root,"micro-work.js"),"utf8");
 const homeJs=await readFile(resolve(root,"uno-public.js"),"utf8");
 const build=await readFile(resolve(root,"scripts/build-worker.mjs"),"utf8");
 assert.doesNotMatch(build,/assets\["index\.html"\] = assets\["micro-work\.html"\]/);
 assert.match(home,/BUSINESS REALITY &amp; EXECUTION SYSTEM/);
 assert.match(home,/GUEST ASSET CREATION/);
 assert.match(home,/NO LIVE CUSTOMER DATA/);
 assert.match(home,/One operating cycle/);
 assert.match(home,/source references and verification rules/);
 assert.match(home,/id="work-form"/);
 assert.match(homeJs,/fetch\("\/api\/guest\/renewal"/);
 assert.match(html,/data-micro-form/);
 assert.match(html,/data-micro-result/);
 assert.match(build,/"\/work":"micro-work.html"/);
 assert.match(js,/fetch\("\/api\/public\/work"/);
 assert.match(js,/TASK NOT COMPLETED/);
 assert.match(js,/No successful result is being claimed/);
 assert.doesNotMatch(home,/secure sign-in|password recovery/i);
});

test("public task interaction exposes execution status and mobile navigation",async()=>{
 const html=await readFile(resolve(root,"micro-work.html"),"utf8");
 const js=await readFile(resolve(root,"micro-work.js"),"utf8");
 assert.match(html,/data-run-state/);
 assert.match(html,/aria-live="polite"/);
 assert.match(html,/data-mobile-toggle/);
 assert.match(js,/aria-expanded/);
 assert.match(js,/NODUS is working/);
 assert.match(js,/COMPLETED/);
 assert.match(js,/FAILED/);
});
