import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");

test("NODUS homepage presents the complete commercial intelligence platform",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 for(const id of ["main","platform","agent","applications","method","trust","readiness","engagement"])assert.ok(html.includes('id="'+id+'"'),"Missing NODUS section "+id);
 for(const token of ["Business memory","Commercial understanding","Work with an owner","Completion with evidence","Revenue intelligence","Marketing operations","Commercial operations","Fail-closed controls","Customer workspaces and memory","Discuss a paid engagement"])assert.ok(html.includes(token),"Missing platform dimension "+token);
 assert.match(html,/Business context\./);
 assert.match(html,/Carried into action/);
 assert.match(html,/CURRENT PRODUCT FOCUS · SUPERVISED SALES OPERATIONS/i);
 assert.match(html,/scope, service period, responsibilities, data boundaries and payment terms/i);
 assert.match(html,/After payment is independently confirmed, private access is issued/i);
 assert.match(html,/href="\/system.html"/);
 assert.match(html,/href="\/customer\.html"/);
 assert.match(html,/href="\/assessment\.html"/);
});

test("interactive sample workspace is explicitly illustrative and performs no customer action",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 for(const label of ["Overview","Pipeline","Follow-through","SAMPLE WORKSPACE","PREVIEW ONLY","NO CUSTOMER DATA","No customer action is performed"])assert.ok(html.includes(label),"Missing sample preview disclosure "+label);
 assert.match(html,/role="tablist"/);
 assert.match(html,/aria-selected="true"/);
 assert.match(html,/data-panel="overview"/);
 assert.match(html,/data-panel="pipeline"/);
 assert.match(html,/data-panel="follow"/);
 assert.match(html,/panel\.hidden=panel\.dataset\.panel!==tab\.dataset\.view/);
});

test("commercial path preserves direct engagement and private activation",async()=>{
 const html=await readFile(resolve(root,"index.html"),"utf8");
 assert.match(html,/Discuss a paid engagement/);
 assert.match(html,/payment terms/i);
 assert.match(html,/private access is issued/i);
 assert.doesNotMatch(html,/\$299|\$399|\$499|PayPal|automatic subscription checkout|NODUSAICDT/i);
});
