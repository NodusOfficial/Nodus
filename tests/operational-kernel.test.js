import test from "node:test";
import assert from "node:assert/strict";
import { runOperationalIntelligence, operationalWorkerRegistry } from "../engine/operational-kernel.js";

const now = "2026-12-20T12:00:00.000Z";
const base = {
  workspaceId: "workspace-a",
  now,
  objective: "Resolve receivables exceptions",
  invoices: [
    { id: "inv-1", number: "A-100", customer_id: "cust-1", amount: 1200, currency: "USD", issued_at: "2026-10-01T00:00:00Z", due_at: "2026-11-01T00:00:00Z", status: "sent" },
    { id: "inv-2", number: "A-101", customer_id: "cust-2", amount: 500, currency: "USD", issued_at: "2026-10-01T00:00:00Z", due_at: "2026-11-01T00:00:00Z", status: "sent" }
  ],
  payments: [
    { id: "pay-1", invoice_id: "inv-1", amount: 200, currency: "USD", received_at: "2026-11-05T00:00:00Z" },
    { id: "pay-2", invoice_id: "missing-invoice", amount: 300, currency: "USD", received_at: "2026-11-05T00:00:00Z" }
  ],
  contracts: [
    { id: "contract-1", customer_id: "cust-1", renewal_at: "2027-01-10T00:00:00Z", notice_deadline_at: "2026-12-01T00:00:00Z", annual_value: 24000, currency: "USD", status: "active" }
  ],
  commitments: [
    { id: "commitment-1", title: "Deliver client report", due_at: "2026-12-01T00:00:00Z", status: "active" }
  ]
};

test("runs the model-free operational kernel and creates evidence-backed operation contracts", () => {
  const result = runOperationalIntelligence(base);
  assert.equal(result.engine, "vishn_model_free_operational_kernel");
  assert.equal(result.model_dependency, "none");
  assert.equal(result.model_calls, 0);
  assert.ok(result.operations.length >= 4);
  assert.ok(result.operations.every(operation => operation.status === "awaiting_human_review"));
  assert.ok(result.operations.every(operation => operation.verification_result.status === "plan_valid"));
  assert.ok(result.operations.every(operation => operation.inputs.some(item => item.resolution === "resolved")));
  assert.equal(result.operation_summary.business_outcomes_verified, 0);
  assert.equal(result.execution_boundary.external_actions_executed, false);
});

test("assigns specialist workers by required capability rather than fixed conversational roles", () => {
  const result = runOperationalIntelligence(base);
  const assigned = new Set(result.operations.map(item => item.assigned_worker));
  assert.ok(assigned.has("receivables_reconciler"));
  const cash = runOperationalIntelligence(base).operations.find(item => item.category === "unallocated_cash");
  assert.equal(cash.assigned_worker, "receivables_reconciler");
  assert.ok(assigned.has("contract_monitor"));
  assert.ok(assigned.has("commitment_monitor"));
  assert.ok(operationalWorkerRegistry.every(worker => worker.capabilities.length > 0));
});

test("preserves missing invoice references as explicit unresolved evidence", () => {
  const result = runOperationalIntelligence(base);
  const cash = result.operations.find(item => item.category === "unallocated_cash");
  assert.ok(cash);
  assert.ok(cash.inputs.some(item => item.record_type === "invoice_reference" && item.resolution === "unresolved"));
  assert.ok(cash.inputs.some(item => item.record_type === "payment" && item.resolution === "resolved"));
});

test("does not claim business outcomes or external execution", () => {
  const result = runOperationalIntelligence(base);
  assert.equal(result.execution_boundary.external_actions_executed, false);
  assert.equal(result.execution_boundary.financial_records_mutated, false);
  assert.equal(result.execution_boundary.customer_contacted, false);
  assert.equal(result.operations.every(item => item.verification_result.business_outcome_verified === false), true);
});

test("returns no invented operations for clean empty input", () => {
  const result = runOperationalIntelligence({ workspaceId: "empty", now, invoices: [], payments: [], contracts: [], commitments: [] });
  assert.equal(result.operations.length, 0);
  assert.equal(result.operation_summary.planned, 0);
  assert.equal(result.operation_summary.unsupported_findings, 0);
});

test("rejects duplicate source identifiers, malformed collections and missing workspace", () => {
  assert.throws(() => runOperationalIntelligence({ ...base, workspaceId: "" }), /workspaceId/);
  assert.throws(() => runOperationalIntelligence({ ...base, invoices: "not-an-array" }), /invoices must be an array/);
  assert.throws(() => runOperationalIntelligence({ ...base, invoices: [base.invoices[0], base.invoices[0]] }), /Duplicate source identifier/);
});

test("produces stable operation IDs and ordering for the same input", () => {
  const a = runOperationalIntelligence(base);
  const b = runOperationalIntelligence(base);
  assert.deepEqual(a.operations.map(item => [item.id, item.assigned_worker, item.priority_score]),
    b.operations.map(item => [item.id, item.assigned_worker, item.priority_score]));
});
