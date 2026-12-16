import test from "node:test";
import assert from "node:assert/strict";
import { buildImprovementCandidate, classifyImprovementFailure } from "../engine/improvement-engine.js";

test("classifies failures without retaining raw customer data", () => {
  assert.equal(classifyImprovementFailure("D1 database constraint failed for customer@example.com"), "database");
  assert.equal(classifyImprovementFailure("Persisted task state did not match"), "task_verification");
  assert.equal(classifyImprovementFailure("Workers AI response was invalid"), "ai_output");
  assert.equal(classifyImprovementFailure("fetch timeout"), "network");
});

test("does not create an improvement proposal from a single transient failure", () => {
  assert.equal(buildImprovementCandidate({ signalType: "worker_failure", category: "network", occurrenceCount: 1 }), null);
});

test("creates a bounded review proposal after recurrence, never executable code", () => {
  const candidate = buildImprovementCandidate({
    signalType: "verification_failure",
    category: "task_verification",
    occurrenceCount: 3,
    workspaceId: "workspace-a",
    now: new Date("2026-12-16T12:00:00.000Z")
  });
  assert.equal(candidate.approval_status, "proposed");
  assert.equal(candidate.risk_level, "medium");
  assert.equal(candidate.proposed_change.production_mutation, false);
  assert.equal(candidate.proposed_change.recurrence_count, 3);
  assert.equal(candidate.guardrails.executable_code_generated, false);
  assert.equal(candidate.guardrails.automatic_merge_enabled, false);
  assert.equal(candidate.guardrails.automatic_deploy_enabled, false);
  assert.ok(candidate.validation_plan.require_human_approval);
});

test("rejects unknown signal types and normalises category keys", () => {
  assert.equal(buildImprovementCandidate({ signalType: "customer_outreach", occurrenceCount: 20 }), null);
  const candidate = buildImprovementCandidate({ signalType: "ai_analysis_failure", category: "bad / output!", occurrenceCount: 2 });
  assert.equal(candidate.proposed_change.failure_class, "badoutput");
});
