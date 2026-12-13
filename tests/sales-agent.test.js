import test from "node:test";
import assert from "node:assert/strict";
import { analyzeSalesPipeline } from "../engine/sales-agent.js";
const NOW=new Date("2026-12-06T10:00:00.000Z");
test("detects overdue follow-ups and returns evidence-backed proposals",()=>{const r=analyzeSalesPipeline({tenantId:"tenant-a",now:NOW,leads:[{id:"l1",company:"Acme",stage:"proposal",next_follow_up_at:"2026-12-01T10:00:00Z",email:"buyer@example.com"}]});assert.equal(r.summary.overdue_follow_ups,1);assert.equal(r.proposals[0].reason,"overdue_follow_up");assert.equal(r.proposals[0].requires_human_approval,true);assert.equal(r.proposals[0].suggested_message,null);assert.match(r.proposals[0].message_suppression_reason,/disabled/);assert.equal(r.proposals[0].tenant_id,"tenant-a");});
test("flags stale opportunities and missing next steps without inventing deal value",()=>{const r=analyzeSalesPipeline({now:NOW,leads:[{id:"l2",stage:"qualified",created_at:"2026-11-20T10:00:00Z",updated_at:"2026-12-06T09:55:00Z",deal_value:"unknown"}]});assert.equal(r.summary.stale_deals,1);assert.equal(r.summary.missing_next_steps,1);assert.equal(r.lead_reviews[0].deal_value,null);assert.equal(r.lead_reviews[0].currency,null);});
test("ignores closed, unknown, and duplicate records",()=>{const r=analyzeSalesPipeline({now:NOW,leads:[{id:"w",stage:"won"},{id:"x",stage:"unknown"},{id:"a",stage:"new"},{id:"a",stage:"new"}]});assert.equal(r.summary.active_leads_reviewed,1);});
test("does not send messages or execute external actions",()=>{const r=analyzeSalesPipeline({now:NOW,leads:[{id:"l",stage:"new"}]});assert.equal(r.autonomy.performed_external_actions,false);assert.equal(r.proposals[0].execution,"internal_task_only");assert.equal(r.proposals[0].requires_human_approval,true);});
test("rejects malformed input and invalid clock",()=>{assert.throws(()=>analyzeSalesPipeline({leads:{}}),/arrays/);assert.throws(()=>analyzeSalesPipeline({now:"not-a-date"}),/timestamp/);});

import { buildCustomerSalesReview, taskPriority } from "../engine/customer-sales.js";

test("recent recorded activity prevents a stale-deal proposal",()=>{
 const r=analyzeSalesPipeline({now:NOW,leads:[{id:"recent",stage:"contacted",updated_at:"2026-11-01T00:00:00Z",next_action:"Wait for reply"}],activities:[{lead_id:"recent",activity_type:"customer_call",created_at:"2026-12-05T00:00:00Z"}]});
 assert.equal(r.summary.stale_deals,0);
 assert.equal(r.proposals.length,0);
});

test("task IDs remain stable across repeated analysis for idempotent task creation",()=>{
 const input={now:NOW,tenantId:"tenant-a",leads:[{id:"repeat",stage:"new",next_follow_up_at:"2026-12-01T00:00:00Z"}]};
 const a=analyzeSalesPipeline(input),b=analyzeSalesPipeline(input);
 assert.equal(a.proposals[0].idempotency_key,b.proposals[0].idempotency_key);
});

test("customer review scopes proposals to its workspace and caps priorities",()=>{
 const leads=Array.from({length:30},(_,i)=>({id:"lead-"+i,stage:"new"}));
 const r=buildCustomerSalesReview({workspaceId:"workspace-b",leads,now:NOW});
 assert.equal(r.proposals.every(x=>x.tenant_id==="workspace-b"),true);
 assert.equal(r.priorities.length,25);
 assert.equal(r.autonomy.performed_external_actions,false);
});

test("task priority thresholds are deterministic",()=>{
 assert.equal(taskPriority(70),"urgent");
 assert.equal(taskPriority(45),"high");
 assert.equal(taskPriority(20),"normal");
 assert.equal(taskPriority(19),"low");
});

test("administrative edits do not make an old opportunity look recently contacted", () => {
 const r=analyzeSalesPipeline({now:new Date("2026-12-07T12:00:00.000Z"),policy:{stale_after_days:7},leads:[{id:"old",stage:"qualified",created_at:"2026-11-20T12:00:00.000Z",updated_at:"2026-12-07T11:55:00.000Z",last_contacted_at:"2026-11-20T12:00:00.000Z",next_action:"Review account"}],activities:[{lead_id:"old",activity_type:"opportunity_updated",created_at:"2026-12-07T11:55:00.000Z"}]});
 assert.equal(r.summary.stale_deals,1);
 assert.equal(r.lead_reviews[0].last_activity_days,17);
 assert.equal(r.proposals[0].reason,"no_recent_customer_activity");
});

test("a recorded customer interaction resets the stale clock", () => {
 const r=analyzeSalesPipeline({now:new Date("2026-12-07T12:00:00.000Z"),policy:{stale_after_days:7},leads:[{id:"recent",stage:"contacted",created_at:"2026-11-01T12:00:00.000Z",updated_at:"2026-12-07T11:55:00.000Z"}],activities:[{lead_id:"recent",activity_type:"customer_call",created_at:"2026-12-06T12:00:00.000Z"}]});
 assert.equal(r.summary.stale_deals,0);
 assert.equal(r.lead_reviews[0].last_activity_days,1);
});

test("never-contacted old leads use creation time rather than update time", () => {
 const r=analyzeSalesPipeline({now:new Date("2026-12-07T12:00:00.000Z"),leads:[{id:"uncontacted",stage:"new",created_at:"2026-11-01T12:00:00.000Z",updated_at:"2026-12-07T11:55:00.000Z"}]});
 assert.equal(r.summary.stale_deals,1);
});

test("unknown activity types do not reset the customer-contact clock",()=>{
 const r=analyzeSalesPipeline({now:new Date("2026-12-07T12:00:00.000Z"),policy:{stale_after_days:7},leads:[{id:"unknown-event",stage:"qualified",created_at:"2026-11-20T12:00:00.000Z",next_action:"Review account"}],activities:[{lead_id:"unknown-event",activity_type:"internal_note",created_at:"2026-12-07T11:55:00.000Z"}]});
 assert.equal(r.summary.stale_deals,1);
 assert.equal(r.proposals[0].reason,"no_recent_customer_activity");
});
