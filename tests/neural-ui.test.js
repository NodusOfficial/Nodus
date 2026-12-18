import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");

test("NODUS product homepage and live workbench remain separate",async()=>{
 const home=await readFile(resolve(root,"index.html"),"utf8");
 const css=await readFile(resolve(root,"micro-work.css"),"utf8");
 const homeJs=await readFile(resolve(root,"micro-work.js"),"utf8");
 const html=await readFile(resolve(root,"micro-work.html"),"utf8");
 const js=await readFile(resolve(root,"micro-work.js"),"utf8");
 const build=await readFile(resolve(root,"scripts/build-worker.mjs"),"utf8");
 assert.match(home,/<title>NODUS — Business Intelligence &amp; Execution/);
 assert.match(home,/BUSINESS OPERATING INTELLIGENCE/);
 assert.match(home,/href="\/work"/);
 assert.match(home,/href="\/research.html"/);
 assert.match(home,/Ambition without/);
 assert.match(home,/central coordinator/);
 assert.ok(home.includes('href="/micro-work.css"'));
 assert.match(homeJs,/sessionStorage/);
 assert.match(css,/--ivory:#f6f1e8/);
 assert.match(home,/data-micro-form/);
 assert.match(html,/data-micro-form/);
 assert.match(html,/data-micro-result/);
 assert.match(html,/Cloudflare Workers AI/);
 assert.match(build,/"\/work":"micro-work.html"/);
 assert.match(build,/"\/research":"research.html"/);
 assert.match(js,/request\("\/api\/guest\/renewal"/);
 assert.match(js,/WORK NOT COMPLETED/);
 assert.match(js,/No successful asset update is being claimed/);
 assert.doesNotMatch(home,/secure sign-in|password recovery|client access/i);
});

test("public task interaction exposes execution status and mobile navigation",async()=>{
 const html=await readFile(resolve(root,"micro-work.html"),"utf8");
 const js=await readFile(resolve(root,"micro-work.js"),"utf8");
 assert.match(html,/data-run-state/);
 assert.match(html,/aria-live="polite"/);
 assert.match(html,/data-mobile-toggle/);
 assert.match(js,/aria-expanded/);
 assert.match(js,/NODUS is analysing/);
 assert.match(js,/ASSET PERSISTED/);
 assert.match(js,/FAILED/);
});
