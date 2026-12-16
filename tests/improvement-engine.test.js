import test from "node:test";
import assert from "node:assert/strict";
import { buildImprovementCandidate, buildInvestigationPlan, classifyImprovementFailure, recordImprovementSignal } from "../engine/improvement-engine.js";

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

test("persists repeated signals and opens one idempotent proposal per tenant", async () => {
  const state = { count: 0, proposalWrites: 0, signalStatus: "observing" };
  const db = {
    prepare(sql) {
      const statement = { sql, args: [], bind(...args) { this.args = args; return this; },
        async run() {
          if (this.sql.includes("INSERT INTO customer_improvement_signals")) state.count += 1;
          if (this.sql.includes("INSERT INTO customer_improvement_proposals")) state.proposalWrites += 1;
          if (this.sql.includes("UPDATE customer_improvement_signals")) state.signalStatus = "proposal_created";
          return { meta: { changes: 1 } };
        },
        async first() { return { id: "signal-1", occurrence_count: state.count, status: state.signalStatus }; }
      };
      return statement;
    }
  };
  const input = {
    workspaceId: "workspace-1", signalType: "worker_failure", category: "network",
    summary: "Scheduled analysis failed repeatedly.", evidence: { failure_class: "network" },
    now: new Date("2026-12-16T12:00:00.000Z")
  };
  const first = await recordImprovementSignal(db, input);
  const second = await recordImprovementSignal(db, input);
  assert.equal(first.proposal_created, false);
  assert.equal(second.proposal_created, true);
  assert.equal(second.occurrence_count, 2);
  assert.equal(state.proposalWrites, 1);
  assert.equal(state.signalStatus, "proposal_created");
});


test("builds a bounded, evidence-aware investigation plan from an allowlisted subsystem map", () => {
  const plan = buildInvestigationPlan({
    signalType: "verification_failure",
    category: "task_verification",
    occurrenceCount: 4,
    evidence: { missing_count: 2, mismatch_count: 1, customer_email: "private@example.com", stack: "secret" }
  });
  assert.equal(plan.status, "hypothesis_for_human_investigation");
  assert.equal(plan.subsystem, "worker_persistence_verification");
  assert.ok(plan.inspect_files.includes("workers/sales-agent.js"));
  assert.ok(plan.regression_tests.includes("tests/engine.test.js"));
  assert.deepEqual(plan.observed_counters, { missing_count: 2, mismatch_count: 1 });
  assert.equal(plan.root_cause_confirmed, false);
  assert.equal(plan.code_generated, false);
  assert.equal(plan.production_mutation, false);
});

test("unknown failure categories receive a safe generic investigation plan", () => {
  const plan = buildInvestigationPlan({ signalType: "worker_failure", category: "../../etc/passwd", occurrenceCount: 2 });
  assert.equal(plan.subsystem, "unclassified_worker_failure");
  assert.deepEqual(plan.inspect_files, ["workers/sales-agent.js", "engine/improvement-engine.js"]);
});
