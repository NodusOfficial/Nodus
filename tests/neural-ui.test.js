import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");

test("NODUS homepage presents the integrated operating company and product structure",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 const css=await readFile(resolve(root,"experience.css"),"utf8");
 const js=await readFile(resolve(root,"experience.js"),"utf8");
 const mark=await readFile(resolve(root,"nodus-mark.svg"),"utf8");
 const lockup=await readFile(resolve(root,"nodus-lockup.svg"),"utf8");
 for(const id of ["premise","platform","method","agent","walkthrough","clients","markets","trust"])assert.ok(html.includes('id="'+id+'"'),"Missing NODUS dimension "+id);
 for(const token of ["hero-product","product-window","signal-ribbon","platform-grid","method-explorer","agent-architecture","walkthrough-shell","client-journey","market-grid","trust-grid"])assert.ok(html.includes(token),"Missing product experience "+token);
 assert.match(html,/Sales work,/);
 assert.match(html,/SALES OPERATIONS, CONNECTED/);
 assert.match(html,/ILLUSTRATIVE DATA/);
 assert.match(html,/not a live agent run/i);
 assert.match(html,/\/customer\.html/);
 assert.match(css,/\.hero-product/);
 assert.match(css,/\.method-explorer/);
 assert.match(css,/\.walkthrough-shell/);
 assert.match(css,/prefers-reduced-motion/);
 assert.match(css,/@media\(max-width:600px\)/);
 assert.match(js,/Sample complete/);
 assert.match(js,/no external action was performed/i);
 assert.match(mark,/viewBox="0 0 160 160"/);
 assert.ok(mark.includes("data:image/webp;base64,"));
 assert.match(mark,/Original supplied artwork cropped to a transparent square canvas without distortion/);
 assert.match(lockup,/NODUS/);
});

test("NODUS sample workflow is labelled and does not claim external execution",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 const js=await readFile(resolve(root,"experience.js"),"utf8");
 assert.match(html,/SAMPLE DATA · SIMULATED/);
 assert.match(html,/NO EXTERNAL ACTIONS ARE PERFORMED/);
 assert.match(html,/Client workspace/);
 assert.match(js,/no external action was performed/i);
 assert.match(js,/aria-selected/);
});

test("homepage preserves the direct-engagement commercial model",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 assert.match(html,/Discuss an engagement/);
 assert.match(html,/scope and payment/i);
 assert.doesNotMatch(html,/\$299|\$399|\$499|PayPal|automatic subscription checkout/i);
});
