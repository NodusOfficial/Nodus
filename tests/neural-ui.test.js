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
 assert.match(home,/<title>NODUS — Website intelligence built on evidence/);
 assert.match(home,/NODUS \/ WEBSITE INTELLIGENCE/);
 assert.match(home,/href="#investigate"/);
 assert.match(home,/href="#investigate"/);
 assert.ok(home.includes("Independence<br>must be earned"));
 assert.match(home,/No model required/);
 assert.ok(home.includes('href="/micro-work.css"'));
 assert.match(homeJs,/sessionStorage/);
 assert.match(css,/--paper:#f6f1e8/);
 assert.match(home,/data-micro-form/);
 assert.match(html,/data-micro-form/);
 assert.match(html,/data-micro-result/);
 assert.match(html,/Cloudflare Workers AI/);
 assert.match(build,/"\/work":"micro-work.html"/);
 assert.match(build,/"\/research":"intelligence.html"/);
 assert.match(js,/request\("\/api\/guest\/renewal"/);
 assert.match(js,/WORK NOT COMPLETED/);
 assert.match(js,/No successful asset update is being claimed/);
 assert.doesNotMatch(home,/secure sign-in|password recovery|client access/i);
});

test("public task interaction exposes execution status and versioned work controls",async()=>{
 const html=await readFile(resolve(root,"micro-work.html"),"utf8");
 const js=await readFile(resolve(root,"micro-work.js"),"utf8");
 assert.match(html,/data-run-state/);
 assert.match(html,/aria-live="polite"/);
 assert.match(html,/data-refine-form/);
 assert.match(html,/Run investigation/);
 assert.match(js,/data-refresh-website/);
 assert.match(html,/aria-live="polite"/);
 assert.match(js,/NODUS is working/);
 assert.match(js,/ASSET PERSISTED/);
 assert.match(js,/FAILED/);
});
