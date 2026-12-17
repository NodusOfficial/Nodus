import test from "node:test";
import assert from "node:assert/strict";
import { deriveLearningProfile, getReviewPreferenceAdjustment } from "../engine/learning.js";
const NOW = new Date("2026-12-17T12:00:00.000Z");
const row = (status, day, tenant="a", extra={}) => ({ tenant_id:tenant, recommendation_type:"overdue_follow_up", feedback_status:status, created_at:`2026-12-${String(day).padStart(2,"0")}T12:00:00.000Z`, ...extra });

test("does not learn from another tenant", () => {
 const p=deriveLearningProfile(Array.from({length:8},()=>row("accepted",16,"other")),{tenantId:"a",now:NOW});
 assert.deepEqual(p.profile,{});
});
test("requires a minimum effective sample before changing review order", () => {
 const p=deriveLearningProfile([row("accepted",16),row("accepted",15),row("rejected",14)],{tenantId:"a",now:NOW});
 assert.equal(getReviewPreferenceAdjustment(p,"overdue_follow_up"),0);
 assert.equal(p.profile.overdue_follow_up.eligible,false);
});
test("bounded adaptation responds to repeated explicit acceptance", () => {
 const p=deriveLearningProfile(Array.from({length:10},()=>row("accepted",16)),{tenantId:"a",now:NOW});
 assert.equal(p.profile.overdue_follow_up.eligible,true);
 assert.ok(getReviewPreferenceAdjustment(p,"overdue_follow_up")>0);
 assert.ok(getReviewPreferenceAdjustment(p,"overdue_follow_up")<=8);
});
test("rejection lowers preference but cannot alter evidence confidence", () => {
 const p=deriveLearningProfile(Array.from({length:10},()=>row("rejected",16)),{tenantId:"a",now:NOW});
 assert.ok(getReviewPreferenceAdjustment(p,"overdue_follow_up")<0);
});
test("unverified completion and ignored feedback do not train the model", () => {
 const p=deriveLearningProfile([
  ...Array.from({length:10},()=>row("completed",16,"a",{outcome_verified:false})),
  ...Array.from({length:10},()=>row("ignored",16))
 ],{tenantId:"a",now:NOW});
 assert.deepEqual(p.profile,{});
});
test("old feedback decays and future feedback is ignored", () => {
 const p=deriveLearningProfile([
  ...Array.from({length:10},()=>({tenant_id:"a",recommendation_type:"overdue_follow_up",feedback_status:"accepted",created_at:"2026-06-01T12:00:00.000Z"})),
  row("rejected",20)
 ],{tenantId:"a",now:NOW});
 assert.equal(p.profile.overdue_follow_up.eligible,false);
});
test("requires tenant scope and valid inputs", () => {
 assert.throws(()=>deriveLearningProfile([]),/tenantId/);
 assert.throws(()=>deriveLearningProfile({}, {tenantId:"a"}),/array/);
});

import { analyzeSalesPipeline } from "../engine/sales-agent.js";
test("learned review preference changes ordering without changing evidence", () => {
 const leads=[{id:"deal-a",company:"Acme",stage:"proposal",next_follow_up_at:"2026-12-01T10:00:00Z"}];
 const feedback=Array.from({length:10},(_,i)=>({tenant_id:"tenant-a",recommendation_type:"overdue_follow_up",feedback_status:"accepted",created_at:"2026-12-16T10:00:00.000Z"}));
 const baseline=analyzeSalesPipeline({tenantId:"tenant-a",leads,now:NOW});
 const learned=analyzeSalesPipeline({tenantId:"tenant-a",leads,feedback,now:NOW});
 assert.ok(learned.proposals[0].priority_score>baseline.proposals[0].priority_score);
 assert.equal(learned.proposals[0].evidence[0].finding,"follow_up_overdue");
 assert.equal(learned.proposals[0].requires_human_approval,true);
 assert.equal(learned.autonomy.performed_external_actions,false);
});
