import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");

test("NODUS homepage presents a complete, evidence-led operating platform",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 const css=await readFile(resolve(root,"experience.css"),"utf8");
 const js=await readFile(resolve(root,"experience.js"),"utf8");
 for(const id of ["platform","method","applications","trust","main"])assert.ok(html.includes('id="'+id+'"'),"Missing NODUS section "+id);
 for(const token of ["hero-visual","visual-frame","capability-grid","system-rail","method-layout","agent-visual","application-grid","client-steps","trust-grid","closing"])assert.ok(html.includes(token),"Missing designed experience "+token);
 assert.match(html,/Business context\./);
 assert.match(html,/Carried into action/);
 assert.match(html,/ILLUSTRATIVE/);
 assert.match(html,/NOT LIVE CUSTOMER DATA/);
 assert.match(html,/Sales operations is the current product focus/i);
 assert.match(html,/Customer operations and broader management workflows describe the platform direction/i);
 assert.match(html,/payment terms/i);
 assert.match(html,/private access is issued/i);
 assert.match(html,/External customer communication/i);
 assert.match(html,/href="\/customer\.html"/);
 assert.match(html,/href="\/assessment\.html"/);
 assert.match(css,/\.hero-visual/);
 assert.match(css,/\.capability-grid/);
 assert.match(css,/\.method-layout/);
 assert.match(css,/\.application-grid/);
 assert.match(css,/prefers-reduced-motion/);
 assert.match(css,/@media\(max-width:560px\)/);
 assert.match(js,/renderView/);
 assert.match(js,/renderMethod/);
 assert.match(js,/aria-selected/);
 assert.match(js,/persisted result is verified/i);
});

test("interactive preview uses only labelled illustrative data",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 const js=await readFile(resolve(root,"experience.js"),"utf8");
 for(const label of ["Overview","Pipeline","Follow-through"])assert.ok(html.includes(label));
 assert.match(html,/SAMPLE WORKSPACE/);
 assert.match(html,/PREVIEW ONLY/);
 assert.match(html,/NO CUSTOMER ACTION PERFORMED/);
 assert.match(js,/ILLUSTRATIVE/);
});

test("commercial path preserves direct engagement and private activation",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 assert.match(html,/Discuss an engagement/);
 assert.match(html,/scope, service period, responsibilities, data boundaries and payment terms/i);
 assert.doesNotMatch(html,/\$299|\$399|\$499|PayPal|automatic subscription checkout|NODUSAICDT/i);
});
