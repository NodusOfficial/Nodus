import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");

test("Sovreth product homepage and live workbench remain separate",async()=>{
 const home=await readFile(resolve(root,"index.html"),"utf8");
 const css=await readFile(resolve(root,"sovreth.css"),"utf8");
 const homeJs=await readFile(resolve(root,"sovreth.js"),"utf8");
 const html=await readFile(resolve(root,"micro-work.html"),"utf8");
 const js=await readFile(resolve(root,"micro-work.js"),"utf8");
 const build=await readFile(resolve(root,"scripts/build-worker.mjs"),"utf8");
 assert.match(home,/<title>SOVRETH — Commitment Intelligence System/);
 assert.match(home,/COMMITMENT INTELLIGENCE SYSTEM/);
 assert.match(home,/href="\/work"/);
 assert.match(home,/href="\/research.html"/);
 assert.match(home,/NOT CLAIMED AS LIVE/);
 assert.match(home,/General public multi-agent orchestration over customer data/);
 assert.match(home,/href="\/sovreth.css"/);
 assert.match(homeJs,/data-panel/);
 assert.match(css,/\.system-panel/);
 assert.doesNotMatch(home,/data-micro-form|name="task"/);
 assert.match(html,/data-micro-form/);
 assert.match(html,/data-micro-result/);
 assert.match(html,/Qwen 3\.8 27B/);
 assert.match(build,/"\/work":"micro-work.html"/);
 assert.match(build,/"\/research":"research.html"/);
 assert.match(js,/fetch\("\/api\/public\/work"/);
 assert.match(js,/TASK NOT COMPLETED/);
 assert.match(js,/No successful result is being claimed/);
 assert.doesNotMatch(home,/secure sign-in|password recovery|client access/i);
});

test("public task interaction exposes execution status and mobile navigation",async()=>{
 const html=await readFile(resolve(root,"micro-work.html"),"utf8");
 const js=await readFile(resolve(root,"micro-work.js"),"utf8");
 assert.match(html,/data-run-state/);
 assert.match(html,/aria-live="polite"/);
 assert.match(html,/data-mobile-toggle/);
 assert.match(js,/aria-expanded/);
 assert.match(js,/SOVRETH is working/);
 assert.match(js,/COMPLETED/);
 assert.match(js,/FAILED/);
});
