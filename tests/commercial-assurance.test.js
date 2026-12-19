import test from "node:test";
import assert from "node:assert/strict";
import { runCommercialAssurance } from "../engine/commercial-assurance.js";

const now = "2026-12-19T12:00:00.000Z";

test("detects overdue receivables using invoice face value less matched receipts", () => {
  const result = runCommercialAssurance({
    workspaceId: "tenant-a", now,
    invoices: [{ id: "inv-1", number: "A-100", customer_id: "c-1", amount: 1200, currency: "USD", issued_at: "2026-10-01T00:00:00Z", due_at: "2026-11-01T00:00:00Z", status: "sent" }],
    payments: [{ id: "pay-1", invoice_id: "inv-1", amount: 200, currency: "USD", received_at: "2026-11-05T00:00:00Z" }]
  });
  assert.equal(result.summary.overdue_invoice_count, 1);
  assert.equal(result.findings[0].financial_exposure, 1000);
  assert.equal(result.findings[0].calculation.matched_payments, 200);
  assert.equal(result.findings[0].calculation.outstanding_balance, 1000);
  assert.deepEqual(result.findings[0].evidence, [{ record_type: "invoice", record_id: "inv-1" }, { record_type: "payment", record_id: "pay-1" }]);
  assert.equal(result.methodology.external_language_model_required, false);
});

test("never aggregates exposure across currencies", () => {
  const result = runCommercialAssurance({
    workspaceId: "tenant-a", now,
    invoices: [
      { id: "usd", number: "US-1", amount: 100, currency: "USD", issued_at: "2026-01-01T00:00:00Z", due_at: "2026-02-01T00:00:00Z" },
      { id: "eur", number: "EU-1", amount: 200, currency: "EUR", issued_at: "2026-01-01T00:00:00Z", due_at: "2026-02-01T00:00:00Z" }
    ]
  });
  assert.deepEqual(result.summary.financial_exposure_by_currency.overdue_receivables_by_currency, { USD: 100, EUR: 200 });
});

test("detects duplicate invoice identities without automatically voiding either record", () => {
  const base = { number: "INV-9", customer_id: "customer-9", amount: 500, currency: "INR", issued_at: "2026-11-01T00:00:00Z", due_at: "2026-12-30T00:00:00Z" };
  const result = runCommercialAssurance({ workspaceId: "tenant-a", now, invoices: [{ ...base, id: "a" }, { ...base, id: "b" }] });
  const finding = result.findings.find(x => x.category === "duplicate_billing");
  assert.ok(finding);
  assert.equal(finding.evidence.length, 2);
  assert.equal(finding.requires_human_review, true);
  assert.match(finding.recommended_resolution, /authorised review/);
});

test("detects unallocated receipts and payment excess separately", () => {
  const result = runCommercialAssurance({
    workspaceId: "tenant-a", now,
    invoices: [{ id: "inv", number: "I-1", amount: 100, currency: "USD", issued_at: "2026-11-01T00:00:00Z", due_at: "2026-12-01T00:00:00Z" }],
    payments: [
      { id: "p1", invoice_id: "inv", amount: 140, currency: "USD", received_at: "2026-12-02T00:00:00Z" },
      { id: "p2", invoice_id: "missing", amount: 25, currency: "USD", received_at: "2026-12-02T00:00:00Z" }
    ]
  });
  assert.ok(result.findings.some(x => x.category === "payment_reconciliation" && x.financial_exposure === 40));
  assert.ok(result.findings.some(x => x.category === "unallocated_cash" && x.financial_exposure === 25));
});

test("flags renewal windows and missed notice dates", () => {
  const result = runCommercialAssurance({
    workspaceId: "tenant-a", now,
    contracts: [{ id: "contract-1", customer_id: "c-1", renewal_at: "2027-01-10T00:00:00Z", notice_deadline_at: "2026-12-01T00:00:00Z", annual_value: 24000, currency: "USD", status: "active" }]
  });
  assert.equal(result.summary.renewal_exposure_count, 1);
  assert.equal(result.findings[0].severity, "critical");
  assert.equal(result.findings[0].financial_exposure, 24000);
  assert.equal(result.findings[0].calculation.notice_deadline_passed, true);
});

test("flags overdue commitments but excludes completed and verified records", () => {
  const result = runCommercialAssurance({
    workspaceId: "tenant-a", now,
    commitments: [
      { id: "late", title: "Deliver client report", due_at: "2026-12-01T00:00:00Z", status: "active", value_amount: 4000, currency: "INR" },
      { id: "done", title: "Completed milestone", due_at: "2026-12-01T00:00:00Z", status: "verified" }
    ]
  });
  assert.equal(result.summary.overdue_commitment_count, 1);
  assert.equal(result.findings[0].id, "overdue-commitment:late");
});

test("reports malformed source records instead of inventing missing values", () => {
  const result = runCommercialAssurance({
    workspaceId: "tenant-a", now,
    invoices: [{ id: "bad", amount: "unknown", currency: "US", issued_at: "not-a-date", due_at: "not-a-date" }]
  });
  assert.equal(result.status, "data_quality_review");
  assert.equal(result.summary.invalid_record_count, 1);
  assert.equal(result.findings.length, 0);
});

test("validates workspace, time and record limits", () => {
  assert.throws(() => runCommercialAssurance({ invoices: [] }), /workspaceId/);
  assert.throws(() => runCommercialAssurance({ workspaceId: "tenant-a", now: "bad" }), /timestamp/);
  assert.throws(() => runCommercialAssurance({ workspaceId: "tenant-a", invoices: Array(50001).fill({}) }), /50,000/);
});

test("does not claim clean books when there are no source records", () => {
  const result = runCommercialAssurance({ workspaceId: "tenant-a", now });
  assert.equal(result.status, "no_exceptions_detected");
  assert.equal(result.summary.findings, 0);
  assert.equal(result.summary.invoices_received, 0);
});
