import test from "node:test";
import assert from "node:assert/strict";
import { evaluateFreightInvoiceDispute } from "../engine/freight-invoice-dispute.js";

const invoice = { id: "inv-1", number: "FRT-1001", currency: "USD", total_minor: 100000 };
const remittance = { id: "rem-1", invoice_id: "inv-1", currency: "USD", paid_minor: 80000 };
const evidence = [{ id: "ev-1", source_type: "proof_of_delivery", source_ref: "pod:7781", observed_at: "2026-12-01T10:00:00Z", polarity: "supporting", verification_status: "verified", verification_ref: "adapter-receipt:pod-7781", verified_by: "source-adapter:podd", verified_at: "2026-12-01T10:01:00Z" }];
const payment = { id: "pay-1", invoice_id: "inv-1", kind: "payment", currency: "USD", status: "posted", amount_minor: 80000, source_ref: "bank:txn-1" };

test("closes only when remittance, ledger, accepted deduction, evidence and balance reconcile", () => {
  const result = evaluateFreightInvoiceDispute({
    invoice, remittance,
    ledger_entries: [payment, { id: "cr-1", invoice_id: "inv-1", kind: "credit", currency: "USD", status: "posted", amount_minor: 20000, source_ref: "credit-note:CN-4" }],
    deductions: [{ id: "ded-1", code: "accessorial_dispute", amount_minor: 20000, status: "accepted", credit_entry_id: "cr-1", decision_ref: "review:42", decision_reason: "Approved against source documentation.", evidence }]
  });
  assert.equal(result.status, "closed");
  assert.equal(result.can_close, true);
  assert.equal(result.balance_due_minor, 0);
  assert.deepEqual(result.anomalies, []);
});

test("does not close an unresolved short-pay even when the remittance arithmetic balances", () => {
  const result = evaluateFreightInvoiceDispute({
    invoice, remittance, ledger_entries: [payment],
    deductions: [{ id: "ded-1", code: "rate_variance", amount_minor: 20000, status: "pending", evidence }]
  });
  assert.equal(result.status, "needs_review");
  assert.equal(result.can_close, false);
  assert.equal(result.balance_due_minor, 20000);
  assert.ok(result.anomalies.some(item => item.code === "UNRESOLVED_DEDUCTION"));
});

test("flags contradictory evidence rather than silently selecting a side", () => {
  const result = evaluateFreightInvoiceDispute({
    invoice, remittance, ledger_entries: [payment],
    deductions: [{ id: "ded-1", code: "shortage", amount_minor: 20000, status: "pending", evidence: [
      ...evidence,
      { id: "ev-2", source_type: "inspection_report", source_ref: "inspection:19", observed_at: "2026-12-02T10:00:00Z", polarity: "contradicting", verification_status: "verified", verification_ref: "adapter-receipt:inspection-19", verified_by: "source-adapter:inspection", verified_at: "2026-12-02T10:01:00Z" }
    ] }]
  });
  assert.ok(result.anomalies.some(item => item.code === "CONFLICTING_EVIDENCE"));
  assert.equal(result.can_close, false);
});

test("reconciles payment reversals and keeps the remaining balance open", () => {
  const result = evaluateFreightInvoiceDispute({
    invoice, remittance: { ...remittance, paid_minor: 70000 },
    ledger_entries: [
      payment,
      { id: "rev-1", invoice_id: "inv-1", kind: "payment_reversal", currency: "USD", status: "posted", amount_minor: 10000, source_ref: "bank:reversal-1", reversal_of: "pay-1" }
    ],
    deductions: [{ id: "ded-1", code: "rate_variance", amount_minor: 20000, status: "pending", evidence }]
  });
  assert.equal(result.ledger.net_payments_minor, 70000);
  assert.equal(result.balance_due_minor, 30000);
  assert.equal(result.can_close, false);
});

test("rejects invalid currency, duplicate ledger IDs, orphan reversals and unsafe amounts", () => {
  assert.throws(() => evaluateFreightInvoiceDispute({ invoice: { ...invoice, currency: "US" }, remittance }), /three-letter currency/);
  assert.throws(() => evaluateFreightInvoiceDispute({ invoice, remittance, ledger_entries: [payment, payment] }), /unique/);
  assert.throws(() => evaluateFreightInvoiceDispute({
    invoice, remittance,
    ledger_entries: [{ id: "rev", invoice_id: "inv-1", kind: "payment_reversal", currency: "USD", status: "posted", amount_minor: 100, source_ref: "bank:r", reversal_of: "missing" }]
  }), /posted original/);
  assert.throws(() => evaluateFreightInvoiceDispute({ invoice: { ...invoice, total_minor: 1.2 }, remittance }), /safe integer/);
});

test("does not accept a rejected deduction as a credit or a credit reused twice", () => {
  const credit = { id: "cr-1", invoice_id: "inv-1", kind: "credit", currency: "USD", status: "posted", amount_minor: 20000, source_ref: "credit-note:CN-4" };
  const result = evaluateFreightInvoiceDispute({
    invoice, remittance,
    ledger_entries: [payment, credit],
    deductions: [{ id: "ded-1", code: "rate_variance", amount_minor: 20000, status: "rejected", decision_ref: "review:43", decision_reason: "Contract record supports billed rate.", evidence }]
  });
  assert.ok(result.anomalies.some(item => item.code === "UNALLOCATED_CREDIT"));
  assert.equal(result.can_close, false);
});

test("does not close when an accepted deduction cites unverified source material", () => {
  const unverified = [{ ...evidence[0], verification_status: "unverified", verification_ref: undefined, verified_by: undefined, verified_at: undefined }];
  const result = evaluateFreightInvoiceDispute({
    invoice, remittance,
    ledger_entries: [payment, { id: "cr-1", invoice_id: "inv-1", kind: "credit", currency: "USD", status: "posted", amount_minor: 20000, source_ref: "credit-note:CN-4" }],
    deductions: [{ id: "ded-1", code: "accessorial_dispute", amount_minor: 20000, status: "accepted", credit_entry_id: "cr-1", decision_ref: "review:42", decision_reason: "Accepted by reviewer.", evidence: unverified }]
  });
  assert.equal(result.can_close, false);
  assert.ok(result.anomalies.some(item => item.code === "ACCEPTED_DEDUCTION_WITH_UNVERIFIED_EVIDENCE"));
  assert.ok(result.anomalies.some(item => item.code === "UNVERIFIED_EVIDENCE"));
});

test("requires a verifier reference and timestamp for verified evidence", () => {
  assert.throws(() => evaluateFreightInvoiceDispute({
    invoice, remittance, ledger_entries: [payment],
    deductions: [{ id: "ded-1", code: "rate_variance", amount_minor: 20000, status: "pending", evidence: [
      { id: "ev-x", source_type: "proof_of_delivery", source_ref: "pod:7781", observed_at: "2026-12-01T10:00:00Z", polarity: "supporting", verification_status: "verified" }
    ] }]
  }), /verification_ref, verified_by and valid verified_at/);
});

test("blocks a resolved decision when source evidence contains a contradiction", () => {
  const contradictory = [
    ...evidence,
    { id: "ev-2", source_type: "inspection_report", source_ref: "inspection:19", observed_at: "2026-12-02T10:00:00Z", polarity: "contradicting", verification_status: "verified", verification_ref: "adapter-receipt:inspection-19", verified_by: "source-adapter:inspection", verified_at: "2026-12-02T10:01:00Z" }
  ];
  const result = evaluateFreightInvoiceDispute({
    invoice, remittance,
    ledger_entries: [payment, { id: "cr-1", invoice_id: "inv-1", kind: "credit", currency: "USD", status: "posted", amount_minor: 20000, source_ref: "credit-note:CN-4" }],
    deductions: [{ id: "ded-1", code: "accessorial_dispute", amount_minor: 20000, status: "accepted", credit_entry_id: "cr-1", decision_ref: "review:42", decision_reason: "Accepted by reviewer.", evidence: contradictory }]
  });
  assert.equal(result.can_close, false);
  assert.ok(result.anomalies.some(item => item.code === "CONFLICTING_EVIDENCE"));
});
