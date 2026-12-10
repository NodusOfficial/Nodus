import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
test("NODUS homepage leads with a usable pipeline diagnostic, not a simulated agent run",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 const css=await readFile(resolve(root,"site.css"),"utf8");
 const js=await readFile(resolve(root,"site.js"),"utf8");
 for(const id of ["open-deals","overdue-deals","stale-deals","missing-deals","run-diagnostic","diagnostic-result"])assert.ok(html.includes('id="'+id+'"'),"Missing diagnostic control "+id);
 assert.match(html,/NO SIGN-UP/);
 assert.match(html,/Processed in this browser only/);
 assert.match(html,/not a revenue forecast/i);
 assert.match(html,/Deterministic/);
 assert.match(html,/Human authority retained/i);
 assert.match(css,/\.diagnostic-shell/);
 assert.match(css,/prefers-reduced-motion/);
 assert.match(js,/function analysePipeline/);
 assert.match(js,/Categories may overlap/);
 assert.doesNotMatch(html,/LIVE SAMPLE RUN|Run sample review|Morning pipeline review/);
});
test("homepage preserves commercial routes and accurate product boundaries",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 for(const path of ["/customer.html","/assessment.html","/agent.html","/architecture.html","/trust.html","/billing.html","/privacy.html","/terms.html"])assert.ok(html.includes(path),"Missing route "+path);
 assert.match(html,/not automatic subscriptions/i);
 assert.match(html,/not autonomously executed/i);
});
