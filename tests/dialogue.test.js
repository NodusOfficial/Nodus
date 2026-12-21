import test from "node:test";
import assert from "node:assert/strict";
import { respondToUser } from "../engine/dialogue.js";

test("Vishn identifies itself and distinguishes Vishn from Sesha", () => {
  const result = respondToUser({ message: "Who are you?" });
  assert.equal(result.engine, "vishn-independent-intelligence");
  assert.equal(result.intent, "identity");
  assert.match(result.answer, /I am Vishn AI/);
  assert.match(result.answer, /Sesha is the business-operations system/);
});

test("Vishn answers workspace status from persisted responsibility records", () => {
  const result = respondToUser({
    message: "What is the workspace status?",
    context: { responsibilities: [
      { id: "r1", status: "active" },
      { id: "r2", status: "blocked" },
      { id: "r3", status: "completed" }
    ] }
  });
  assert.equal(result.intent, "workspace_status");
  assert.match(result.answer, /3 recorded responsibilities/);
  assert.match(result.answer, /1 active, 1 blocked/);
  assert.equal(result.evidence.length, 3);
});

test("Vishn answers overdue invoice questions from latest assessment only", () => {
  const result = respondToUser({
    message: "Which invoices are overdue?",
    context: { receivablesAssessments: [{
      id: "a1", asOf: "2026-12-21",
      invoices: [
        { invoiceId: "INV-1", status: "overdue", outstandingMinor: 12500, currency: "USD", dueDate: "2026-12-01", paymentIds: [] },
        { invoiceId: "INV-2", status: "paid", outstandingMinor: 0, currency: "USD", dueDate: "2026-12-10", paymentIds: ["P-1"] }
      ],
      unmatchedPayments: [], exceptions: [], totals: { USD: { outstandingMinor: 12500, overdueMinor: 12500 } },
      verification: { limitations: ["Settlement is not independently confirmed."] }
    }] }
  });
  assert.equal(result.intent, "overdue_receivables");
  assert.match(result.answer, /INV-1/);
  assert.match(result.answer, /125.00/);
  assert.doesNotMatch(result.answer, /INV-2/);
  assert.equal(result.evidence[0].ref, "assessment:a1");
});

test("Vishn resolves an invoice identifier and reports missing invoices honestly", () => {
  const context = { receivablesAssessments: [{
    id: "a2", invoices: [{ invoiceId: "INV-7", status: "open", outstandingMinor: 30000, currency: "INR", dueDate: "2026-12-30", paymentIds: [] }],
    unmatchedPayments: [], exceptions: [], totals: {}
  }] };
  const found = respondToUser({ message: "What is the status of invoice INV-7?", context });
  assert.equal(found.intent, "invoice_detail");
  assert.match(found.answer, /INV-7 is open/);
  const missing = respondToUser({ message: "Show invoice INV-99", context });
  assert.equal(missing.intent, "invoice_not_found");
  assert.match(missing.answer, /could not find invoice INV-99/);
});

test("Vishn refuses to fabricate answers outside the installed capability boundary", () => {
  const result = respondToUser({ message: "Explain the latest advances in quantum gravity." });
  assert.equal(result.intent, "outside_current_capability");
  assert.equal(result.confidence, "limited");
  assert.match(result.answer, /will not invent an answer/);
});

test("Vishn rejects empty and oversized messages", () => {
  assert.throws(() => respondToUser({ message: "" }), /1–4,000 characters/);
  assert.throws(() => respondToUser({ message: "x".repeat(4001) }), /1–4,000 characters/);
});


test("Vishn lists blocked responsibilities and their recorded blockers", () => {
  const result = respondToUser({
    message: "What is blocked?",
    context: { responsibilities: [
      { id: "r-1", title: "Prepare clinic proposal", status: "blocked", currentState: { blocker: "Approved pricing is missing." } },
      { id: "r-2", title: "Complete onboarding", status: "completed", currentState: {} }
    ] }
  });
  assert.equal(result.intent, "responsibility_list");
  assert.match(result.answer, /Prepare clinic proposal/);
  assert.match(result.answer, /Approved pricing is missing/);
  assert.doesNotMatch(result.answer, /Complete onboarding/);
});

test("Vishn summarises recent recorded events with evidence references", () => {
  const result = respondToUser({
    message: "Show recent activity",
    context: { responsibilities: [{
      id: "r-1", title: "Prepare clinic proposal", status: "active",
      events: [{ id: "e-1", type: "proposal_asset_generated", at: "2026-12-21T10:00:00.000Z" }]
    }] }
  });
  assert.equal(result.intent, "recent_activity");
  assert.match(result.answer, /proposal asset generated/);
  assert.equal(result.evidence[0].ref, "event:e-1");
});
