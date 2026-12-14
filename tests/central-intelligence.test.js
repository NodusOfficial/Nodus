import test from "node:test";
import assert from "node:assert/strict";
import { buildCustomerSalesReview, taskPriority } from "../engine/customer-sales.js";
import { runCentralIntelligence } from "../engine/central-intelligence.js";

const now = "2026-12-14T00:00:00.000Z";
const overdueLead = {
  id: "lead-a", name: "Buyer A", company: "Northstar", stage: "proposal",
  deal_value: 84000, currency: "USD", created_at: "2026-11-01T00:00:00.000Z",
  next_follow_up_at: "2026-12-01T00:00:00.000Z", next_action: "Review proposal"
};

test("customer review exposes a supervised Central Intelligence decision", () => {
  const review = buildCustomerSalesReview({ workspaceId: "workspace-a", now, leads: [overdueLead] });
  assert.equal(review.proposals[0].tenant_id, "workspace-a");
  assert.equal(review.proposals[0].requires_human_approval, true);
  assert.equal(review.proposals[0].execution, "internal_task_only");
  assert.equal(review.autonomy.performed_external_actions, false);
  assert.equal(review.central_intelligence.status, "review_ready");
  assert.equal(review.central_intelligence.guardrails.workspace_scope, "workspace-a");
  assert.equal(review.central_intelligence.guardrails.external_communications, false);
  assert.equal(review.central_intelligence.priority_actions.length, 1);
});

test("Central Intelligence traces specialist stages and verifies evidence before delivery", () => {
  const result = runCentralIntelligence({
    workspaceId: "workspace-a",
    objective: "Find overdue follow-ups and pipeline risk",
    now, leads: [overdueLead], outcomes: [{ outcome_type: "won", recorded_value: 5000, currency: "USD" }]
  });
  assert.equal(result.status, "review_ready");
  assert.equal(result.objective.focus, "follow_up_integrity");
  assert.deepEqual(result.trace.map(step => step.stage), [
    "business_memory", "opportunity_and_risk", "recommendation",
    "independent_verification", "delivery"
  ]);
  assert.equal(result.trace[3].verified, 1);
  assert.equal(result.priority_actions[0].requires_human_approval, true);
  assert.equal(result.priority_actions[0].execution, "internal_task_only");
  assert.equal(result.outcome_feedback.counts.won, 1);
});

test("Central Intelligence withholds actions when no source opportunities exist", () => {
  const result = runCentralIntelligence({ workspaceId: "workspace-a", now, leads: [], activities: [] });
  assert.equal(result.status, "insufficient_data");
  assert.equal(result.metrics.records_received, 0);
  assert.equal(result.priority_actions.length, 0);
  assert.equal(result.forecast.status, "withheld");
});

test("Central Intelligence rejects missing workspace identity and invalid objectives", () => {
  assert.throws(() => runCentralIntelligence({ leads: [] }), /workspaceId/);
  assert.throws(() => runCentralIntelligence({ workspaceId: "workspace-a", objective: "" }), /objective/);
  assert.throws(() => runCentralIntelligence({ workspaceId: "workspace-a", objective: "x".repeat(1201) }), /objective/);
});

test("task priority mapping remains deterministic", () => {
  assert.equal(taskPriority(80), "urgent");
  assert.equal(taskPriority(50), "high");
  assert.equal(taskPriority(25), "normal");
  assert.equal(taskPriority(2), "low");
});

test("Central Intelligence carries Business Memory into its tenant-scoped decision", () => {
  const profile={company:"Northstar Supply",industry:"Wholesale distribution",revenue_model:"B2B recurring supply",target_customers:"Regional retailers",sales_process:"Qualification → sample → proposal",profile_status:"complete"};
  const result=runCentralIntelligence({workspaceId:"workspace-a",now,leads:[overdueLead],businessProfile:profile});
  assert.equal(result.business_context.industry,"Wholesale distribution");
  assert.equal(result.business_context.profile_status,"complete");
  assert.equal(result.metrics.business_profile_fields_populated,5);
  assert.equal(result.guardrails.workspace_scope,"workspace-a");
});
