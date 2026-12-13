import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const html=readFileSync(resolve(root,"demo.html"),"utf8");
const script=readFileSync(resolve(root,"app/demo.js"),"utf8");
test("public demo exposes task accountability, delivery status and execution counts",()=>{
 assert.match(html,/Task accountability/);
 assert.match(html,/id="task-audit"/);
 assert.match(html,/id="delivery-status"/);
 assert.match(html,/id="task-count"/);
 assert.match(script,/assigned micro-tasks/i);
 assert.match(script,/output_snapshot_hash/);
 assert.match(script,/independent_verification/);
 assert.match(script,/cross_check/);
 assert.match(script,/No findings were delivered/);
});
