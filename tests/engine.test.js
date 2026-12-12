import test from "node:test";
import assert from "node:assert/strict";
import { runPipeline, verifyExecution } from "../engine/pipeline.js";
import { classifyAction, evaluatePermission, evaluateSpendLimit } from "../engine/permissions.js";
import { validateMemoryEntry } from "../engine/memory.js";

test("unknown actions default to the most restrictive tier", () => {
  assert.equal(classifyAction("arbitrary_external_write"), "L3");
  assert.equal(classifyAction("task.create"), "L1");
  assert.equal(evaluatePermission({ type:"payment_capture" }, {}, null).decision, "approval_required");
});

test("kill switch blocks even otherwise pre-authorized internal work", () => {
  const result = evaluatePermission({ type:"task.create" }, { pause_all:1 }, null);
  assert.equal(result.decision, "blocked");
});

test("daily spend limits fail closed when no budget is configured", () => {
  assert.equal(evaluateSpendLimit(100, {}).allowed, false);
  assert.equal(evaluateSpendLimit(100, { max_daily_spend_minor:500, spent_today_minor:450, date:new Date().toISOString().slice(0,10) }).allowed, false);
});

test("unverified facts are downgraded and AI cannot create facts or forecasts", () => {
  const unverified = validateMemoryEntry({ kind:"fact",source_kind:"founder",subject:"pipeline",content:"Revenue is growing",confidence:0.8 });
  assert.equal(unverified.ok, true);
  assert.equal(unverified.entry.kind, "assumption");
  const ai = validateMemoryEntry({ kind:"fact",source_kind:"ai",subject:"pipeline",content:"Revenue is growing",confidence:0.8,verified:true });
  assert.equal(ai.ok, true);
  assert.equal(ai.entry.kind, "assumption");
});

test("forecasts require a valid horizon", () => {
  const invalid = validateMemoryEntry({ kind:"forecast",source_kind:"founder",subject:"sales",content:"Expected sales",confidence:0.5 });
  assert.equal(invalid.ok, false);
  const valid = validateMemoryEntry({ kind:"forecast",source_kind:"founder",subject:"sales",content:"Expected sales",confidence:0.5,valid_until:"2027-01-01T00:00:00.000Z" });
  assert.equal(valid.ok, true);
});

test("pipeline does not report a missing executor as completed", async () => {
  const result = await runPipeline({ question:"Review the current business", data:{} }, {
    checkPermission: async () => ({ decision:"execute",tier:"L1",reason:"test" })
  });
  assert.equal(result.status, "execution_unavailable");
});

test("pipeline verifies a completed internal action from executor evidence", async () => {
  const result = await runPipeline({
    question:"Review overdue follow-ups",
    data:{ leads:[{ id:"lead-1",company:"Acme",status:"qualified",next_follow_up_at:"2020-01-01T00:00:00.000Z" }] }
  }, {
    checkPermission: async () => ({ decision:"execute",tier:"L1",reason:"test" }),
    execute: async () => ({ executed:true,results:[{ success:true,verified:true,task_id:"task-1" }] }),
    record: async () => ({ recorded:true,id:"decision-1" }),
    updateMemory: async () => ({ updated:true })
  });
  assert.equal(result.status, "completed");
  assert.equal(result.verification.verified, true);
  assert.equal(result.trace.length, 12);
});

test("execution claims without verified results are rejected", () => {
  assert.equal(verifyExecution({ executed:true,results:[{ success:true }] }).verified, false);
});
