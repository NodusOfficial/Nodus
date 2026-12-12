import test from "node:test";
import assert from "node:assert/strict";
import { buildCustomerSalesReview, taskPriority } from "../engine/customer-sales.js";
test("customer review is explicitly workspace-scoped and only proposes internal tasks",()=>{
 const r=buildCustomerSalesReview({workspaceId:"workspace-a",now:"2026-12-06T00:00:00Z",leads:[{id:"a",stage:"qualified",next_follow_up_at:"2026-12-01T00:00:00Z"}]});
 assert.equal(r.proposals[0].tenant_id,"workspace-a");
 assert.equal(r.proposals[0].requires_human_approval,true);
 assert.equal(r.proposals[0].execution,"internal_task_only");
 assert.equal(r.autonomy.performed_external_actions,false);
});
test("task priority mapping is deterministic",()=>{assert.equal(taskPriority(80),"urgent");assert.equal(taskPriority(50),"high");assert.equal(taskPriority(25),"normal");assert.equal(taskPriority(2),"low")});
test("requires workspace identity",()=>assert.throws(()=>buildCustomerSalesReview({leads:[]}),/workspaceId/));
