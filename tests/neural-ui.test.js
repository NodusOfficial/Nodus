import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");

test("Vishn AI product homepage and live workbench remain separate",async()=>{
 const home=await readFile(resolve(root,"index.html"),"utf8");
 const css=await readFile(resolve(root,"vishn.css"),"utf8");
 const homeJs=await readFile(resolve(root,"vishn.js"),"utf8");
 const html=await readFile(resolve(root,"micro-work.html"),"utf8");
 const js=await readFile(resolve(root,"micro-work.js"),"utf8");
 const build=await readFile(resolve(root,"scripts/build-worker.mjs"),"utf8");
 assert.match(home,/<title>Vishn AI — Business intelligence, grounded in evidence/);
 assert.match(home,/BUSINESS INTELLIGENCE SYSTEMS/);
 assert.match(home,/href="\/assurance"/);
 assert.match(home,/href="\/research.html"/);
 assert.match(home,/model-independent commercial assurance engine/);
 assert.match(home,/without uploading your files/);
 assert.ok(home.includes('href="/vishn.css"'));
 assert.match(homeJs,/IntersectionObserver/);
 assert.match(css,/\.feature-grid/);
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
 assert.match(js,/Vishn AI is working/);
 assert.match(js,/COMPLETED/);
 assert.match(js,/FAILED/);
});
