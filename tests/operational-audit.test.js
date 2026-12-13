import test from "node:test";
import assert from "node:assert/strict";
import {evaluateOperationalAudit} from "../engine/operational-audit.js";
const base={follow_up:"weekly",tools:"crm",project_tracking:"pm_tool",client_review:"monthly",pipeline_review:"weekly",challenge:"Poor visibility into priorities"};
test("flags self-reported follow-up, pipeline and delivery gaps",()=>{
 const result=evaluateOperationalAudit({...base,follow_up:"irregular",tools:"spreadsheet",project_tracking:"chat"});
 assert.deepEqual(result.map(x=>x.key),["follow_through","pipeline_visibility","delivery_control"]);
 assert.ok(result.every(x=>x.evidence&&x.action));
});
test("returns no findings when answers indicate structured operating controls",()=>{
 assert.deepEqual(evaluateOperationalAudit(base),[]);
});
test("flags founder dependency as a separate operating risk",()=>{
 const result=evaluateOperationalAudit({...base,challenge:"Too much work depends on the founder"});
 assert.equal(result[0].key,"founder_dependency");
});
