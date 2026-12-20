import test from "node:test";
import assert from "node:assert/strict";
import {
  createResponsibility,
  observeResponsibility,
  planResponsibility,
  recordOperationResult,
  verifyResponsibility
} from "../engine/responsibility-kernel.js";

const base = () => createResponsibility({
  id: "resp-001",
  organizationId: "org-001",
  objective: "Resolve the outstanding invoice balance",
  currentState: { invoice: { outstanding: 1200, status: "open" } },
  desiredState: { invoice: { outstanding: 0, status: "paid" } },
  requiredInputs: ["invoice", "payment_ledger"],
  evidenceIds: ["invoice:INV-1"],
  constraints: ["Do not send customer communications without approval."],
  allowedActions: [
    { id: "inspect-ledger", actionClass: "read", satisfies: ["balance-zero"], requiresApproval: false },
    { id: "send-reminder", actionClass: "external_write", satisfies: ["customer-contact"], requiresApproval: false }
  ],
  successCriteria: [
    { id: "balance-zero", path: "invoice.outstanding", operator: "equals", expected: 0, verificationType: "state" },
    { id: "customer-contact", path: "communications.lastStatus", operator: "equals", expected: "delivered", verificationType: "provider_confirmation" }
  ]
}, new Date("2026-12-20T10:00:00Z"));

test("responsibility contract validates and records initial event", () => {
  const responsibility = base();
  assert.equal(responsibility.status, "active");
  assert.equal(responsibility.events[0].type, "responsibility_created");
  assert.equal(responsibility.successCriteria.length, 2);
});

test("contract rejects missing objectives and duplicate criteria", () => {
  assert.throws(() => createResponsibility({}), /id, organizationId and objective/);
  assert.throws(() => createResponsibility({
    id: "r", organizationId: "o", objective: "x", currentState: {}, desiredState: {},
    requiredInputs: [], evidenceIds: [], constraints: [], allowedActions: [],
    successCriteria: [
      { id: "same", path: "a", operator: "exists", verificationType: "state" },
      { id: "same", path: "b", operator: "exists", verificationType: "state" }
    ]
  }), /unique/);
});

test("observation evaluates explicit criteria and does not claim completion without evidence", () => {
  const responsibility = base();
  const noEvidence = observeResponsibility(responsibility, {
    invoice: { outstanding: 0 }, communications: { lastStatus: "delivered" }
  }, []);
  assert.equal(noEvidence.satisfiedCount, 2);
  assert.equal(noEvidence.complete, false);
  const observed = observeResponsibility(responsibility, {
    invoice: { outstanding: 1200 }, communications: { lastStatus: "not_sent" }
  }, ["ledger:snapshot-1"]);
  assert.equal(observed.unmetCount, 2);
});

test("planner only selects allowlisted actions and forces approval for external writes", () => {
  const responsibility = base();
  const observed = observeResponsibility(responsibility, {
    invoice: { outstanding: 1200 }, communications: { lastStatus: "not_sent" }
  }, ["ledger:snapshot-1"]);
  const plan = planResponsibility(responsibility, observed);
  assert.equal(plan.operations.length, 2);
  assert.equal(plan.status, "awaiting_approval");
  assert.equal(plan.operations.find(item => item.actionId === "send-reminder").requiresApproval, true);
  assert.ok(plan.operations.every(item => item.idempotencyKey));
});

test("external action cannot be recorded without explicit approval", () => {
  const responsibility = base();
  const operation = {
    id: "op-1", actionId: "send-reminder", actionClass: "external_write",
    requiresApproval: true, idempotencyKey: "resp-001:send-reminder:1"
  };
  assert.throws(() => recordOperationResult(responsibility, operation, {
    success: true, executionId: "provider-1"
  }), /explicit approval/);
});

test("successful execution needs an execution ID and records an append-only event", () => {
  const responsibility = base();
  const operation = {
    id: "op-1", actionId: "inspect-ledger", actionClass: "read",
    requiresApproval: false, idempotencyKey: "resp-001:inspect-ledger:1"
  };
  assert.throws(() => recordOperationResult(responsibility, operation, { success: true }), /execution ID/);
  const next = recordOperationResult(responsibility, operation, { success: true, executionId: "run-77" });
  assert.equal(next.events.at(-1).type, "operation_executed");
  assert.equal(next.events.at(-1).data.executionId, "run-77");
  assert.equal(responsibility.events.length, 1);
});

test("completion requires every criterion and evidence; incomplete verification remains active", () => {
  const responsibility = base();
  const incomplete = observeResponsibility(responsibility, {
    invoice: { outstanding: 0 }, communications: { lastStatus: "not_sent" }
  }, ["ledger:snapshot-2"]);
  const pending = verifyResponsibility(responsibility, incomplete);
  assert.equal(pending.status, "active");
  assert.equal(pending.outcomeIds.length, 0);

  const complete = observeResponsibility(responsibility, {
    invoice: { outstanding: 0 }, communications: { lastStatus: "delivered" }
  }, ["ledger:snapshot-3", "provider:delivery-9"]);
  const verified = verifyResponsibility(responsibility, complete);
  assert.equal(verified.status, "completed");
  assert.equal(verified.outcomeIds.length, 1);
  assert.equal(verified.events.at(-1).type, "outcome_verified");
});

test("unknown action IDs are rejected instead of being executed", () => {
  const responsibility = base();
  assert.throws(() => recordOperationResult(responsibility, {
    id: "op-x", actionId: "delete-bank-account", requiresApproval: false
  }, { success: true, executionId: "x" }), /allowlist/);
});
