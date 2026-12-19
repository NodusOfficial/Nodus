import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const read=path=>readFile(resolve(root,path),"utf8");

test("Vishn AI homepage, research section and Operations product form one public experience",async()=>{
 const home=await read("index.html"),css=await read("vishn.css"),js=await read("vishn.js");
 const product=await read("assurance.html"),productJs=await read("assurance.js"),build=await read("scripts/build-worker.mjs");
 assert.match(home,/<title>Vishn AI — Intelligence for business operations/);
 assert.match(home,/INDEPENDENT AI RESEARCH & ENGINEERING/);
 assert.match(home,/Vishn Operations/);
 assert.match(home,/href="\/assurance"/);
 assert.match(home,/href="\/research"/);
 assert.match(home,/href="\/agent"/);
 assert.ok(home.includes('href="/vishn.css"'));
 assert.match(js,/aria-expanded/);
 assert.match(css,/\.principle-grid/);
 assert.doesNotMatch(home,/NODUS|Qwen|Llama|Claude|secure sign-in|password recovery/i);
 assert.match(product,/NO LANGUAGE MODEL/);
 assert.match(product,/NO FILE UPLOAD/);
 assert.match(productJs,/runIndependentOrchestration/);
 assert.match(productJs,/parseCsvRecords/);
 assert.doesNotMatch(productJs,/fetch\s*\(/);
 assert.match(build,/"\/work":"assurance.html"/);
 assert.match(build,/"\/research":"research.html"/);
 assert.doesNotMatch(build,/micro-work\.js|micro-work\.css|uno-public\.css|uno-public\.js/);
});

test("the independent agent demo exposes execution status and all four specialist roles",async()=>{
 const html=await read("agent.html"),js=await read("agent.js"),engine=await read("engine/independent-orchestrator.js");
 assert.match(html,/data-run-state/);
 assert.match(html,/aria-live="polite"/);
 assert.match(html,/data-mobile-toggle/);
 assert.match(js,/aria-expanded/);
 assert.match(js,/api\/demo\/independent-orchestration/);
 assert.match(engine,/Promise\.allSettled/);
 for(const key of ["receivables_agent","pipeline_agent","commitments_agent","opportunity_agent"])assert.ok(html.includes('data-agent="'+key+'"'));
 assert.match(js,/record_id/);
 assert.match(engine,/model_calls:0/);
});
