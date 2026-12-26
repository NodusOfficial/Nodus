/**
 * Deterministic dispute accounting for freight invoices.
 *
 * Models the evidence and ledger conditions required to close a short-pay case.
 * This module does not make legal decisions, contact counterparties, or mutate books.
 * Amounts are integer minor units; model-generated text is never accepted as proof.
 */
const text = (value, max = 240) => typeof value === "string" ? value.trim().slice(0, max) : "";
const isObject = value => !!value && typeof value === "object" && !Array.isArray(value);
const safeMinor = (value, label, { zero = false } = {}) => {
  if (!Number.isSafeInteger(value) || (zero ? value < 0 : value <= 0)) {
    throw new Error(label + (zero ? " must be a non-negative safe integer." : " must be a positive safe integer."));
  }
  return value;
};
const sum = values => values.reduce((total, value) => total + value, 0);
const unique = values => new Set(values).size === values.length;

const ENTRY_KINDS = new Set(["payment", "payment_reversal", "credit", "credit_reversal"]);
const DEDUCTION_STATES = new Set(["pending", "accepted", "rejected"]);
const EVIDENCE_POLARITIES = new Set(["supporting", "contradicting", "neutral"]);
const EVIDENCE_STATES = new Set(["verified", "unverified", "conflicted"]);

function normalizeEvidence(items, deductionId) {
  if (!Array.isArray(items)) throw new Error("Evidence must be an array.");
  return items.map((item, index) => {
    if (!isObject(item)) throw new Error("Evidence item " + index + " must be an object.");
    const id = text(item.id, 160);
    const sourceType = text(item.source_type, 80);
    const sourceRef = text(item.source_ref, 500);
    const observedAt = text(item.observed_at, 80);
    const polarity = text(item.polarity, 20);
    const verificationStatus = text(item.verification_status, 20);
    const verificationRef = text(item.verification_ref, 500);
    const verifiedAt = text(item.verified_at, 80);
    const verifiedBy = text(item.verified_by, 160);
    if (!id || !sourceType || !sourceRef || !Number.isFinite(Date.parse(observedAt)) || !EVIDENCE_POLARITIES.has(polarity) || !EVIDENCE_STATES.has(verificationStatus)) {
      throw new Error("Evidence requires id, source_type, source_ref, valid observed_at, supported polarity and verification_status.");
    }
    if (verificationStatus === "verified" && (!verificationRef || !verifiedBy || !Number.isFinite(Date.parse(verifiedAt)))) {
      throw new Error("Verified evidence requires verification_ref, verified_by and valid verified_at.");
    }
    return { id, deduction_id: deductionId, source_type: sourceType, source_ref: sourceRef, observed_at: new Date(observedAt).toISOString(), polarity, verification_status: verificationStatus, verification_ref: verificationRef || null, verified_by: verifiedBy || null, verified_at: Number.isFinite(Date.parse(verifiedAt)) ? new Date(verifiedAt).toISOString() : null };
  });
}

function normalizeLedger(entries, invoice) {
  if (!Array.isArray(entries)) throw new Error("ledger_entries must be an array.");
  const ids = entries.map(entry => text(entry?.id, 160));
  if (ids.some(id => !id) || !unique(ids)) throw new Error("Ledger entry IDs must be present and unique.");
  const byId = new Map();
  const normalized = entries.map(entry => {
    if (!isObject(entry)) throw new Error("Ledger entries must be objects.");
    const id = text(entry.id, 160), invoiceId = text(entry.invoice_id, 160);
    const kind = text(entry.kind, 40), currency = text(entry.currency, 3).toUpperCase();
    const status = text(entry.status, 20), reference = text(entry.source_ref, 500);
    const amount = safeMinor(entry.amount_minor, "Ledger amount");
    if (invoiceId !== invoice.id || currency !== invoice.currency) throw new Error("Ledger entry " + id + " does not match invoice identity or currency.");
    if (!ENTRY_KINDS.has(kind) || !["posted", "pending", "void"].includes(status) || !reference) {
      throw new Error("Ledger entry " + id + " has an unsupported kind, status or missing source reference.");
    }
    const reversalOf = text(entry.reversal_of, 160) || null;
    if (kind.endsWith("_reversal") !== !!reversalOf) throw new Error("Reversal entries must identify exactly one original entry.");
    const item = { id, invoice_id: invoiceId, kind, currency, status, amount_minor: amount, source_ref: reference, reversal_of: reversalOf };
    byId.set(id, item);
    return item;
  });
  for (const entry of normalized) {
    if (!entry.reversal_of) continue;
    const original = byId.get(entry.reversal_of);
    const expectedKind = entry.kind === "payment_reversal" ? "payment" : "credit";
    if (!original || original.kind !== expectedKind || original.status !== "posted") {
      throw new Error("Reversal " + entry.id + " must reference a posted original " + expectedKind + ".");
    }
  }
  for (const original of normalized.filter(item => item.kind === "payment" || item.kind === "credit")) {
    const reversalKind = original.kind + "_reversal";
    const reversed = sum(normalized.filter(item => item.kind === reversalKind && item.reversal_of === original.id && item.status === "posted").map(item => item.amount_minor));
    if (reversed > original.amount_minor) throw new Error("Reversals exceed original ledger entry " + original.id + ".");
  }
  return { entries: normalized, byId };
}

export function evaluateFreightInvoiceDispute({ invoice, remittance, ledger_entries = [], deductions = [], now = new Date().toISOString() } = {}) {
  if (!isObject(invoice)) throw new Error("invoice is required.");
  const invoiceId = text(invoice.id, 160);
  const number = text(invoice.number, 100);
  const currency = text(invoice.currency, 3).toUpperCase();
  const total = safeMinor(invoice.total_minor, "Invoice total");
  if (!invoiceId || !number || !/^[A-Z]{3}$/.test(currency)) throw new Error("Invoice requires id, number and a three-letter currency.");
  if (!Number.isFinite(Date.parse(now))) throw new Error("now must be a valid timestamp.");
  const normalizedInvoice = { id: invoiceId, number, currency, total_minor: total };

  if (!isObject(remittance) || text(remittance.invoice_id, 160) !== invoiceId) throw new Error("A remittance for this invoice is required.");
  const remittanceId = text(remittance.id, 160);
  const remittancePaid = safeMinor(remittance.paid_minor, "Remittance paid amount", { zero: true });
  if (!remittanceId || text(remittance.currency, 3).toUpperCase() !== currency) throw new Error("Remittance identity or currency does not match the invoice.");

  const ledger = normalizeLedger(ledger_entries, normalizedInvoice);
  const posted = ledger.entries.filter(item => item.status === "posted");
  const paymentOriginals = posted.filter(item => item.kind === "payment");
  const creditOriginals = posted.filter(item => item.kind === "credit");
  const paymentReversals = posted.filter(item => item.kind === "payment_reversal");
  const creditReversals = posted.filter(item => item.kind === "credit_reversal");
  const netPayments = sum(paymentOriginals.map(item => item.amount_minor)) - sum(paymentReversals.map(item => item.amount_minor));
  const netCredits = sum(creditOriginals.map(item => item.amount_minor)) - sum(creditReversals.map(item => item.amount_minor));

  if (!Array.isArray(deductions)) throw new Error("deductions must be an array.");
  const deductionIds = deductions.map(item => text(item?.id, 160));
  if (deductionIds.some(id => !id) || !unique(deductionIds)) throw new Error("Deduction IDs must be present and unique.");
  const normalizedDeductions = deductions.map(item => {
    if (!isObject(item)) throw new Error("Deduction must be an object.");
    const id = text(item.id, 160), code = text(item.code, 80), state = text(item.status, 20);
    const amount = safeMinor(item.amount_minor, "Deduction amount");
    if (!code || !DEDUCTION_STATES.has(state)) throw new Error("Deduction " + id + " has an unsupported code or state.");
    const evidence = normalizeEvidence(item.evidence || [], id);
    const decisionRef = text(item.decision_ref, 500);
    const decisionReason = text(item.decision_reason, 1000);
    const creditEntryId = text(item.credit_entry_id, 160) || null;
    if (state !== "pending" && (!decisionRef || !decisionReason)) throw new Error("Resolved deductions require a traceable decision reference and reason.");
    if (state === "accepted" && !creditEntryId) throw new Error("Accepted deductions must link to a posted credit ledger entry.");
    if (state === "rejected" && creditEntryId) throw new Error("Rejected deductions cannot link to a credit entry.");
    return { id, code, status: state, amount_minor: amount, evidence, decision_ref: decisionRef || null, decision_reason: decisionReason || null, credit_entry_id: creditEntryId };
  });

  const anomalies = [];
  const allEvidenceIds = normalizedDeductions.flatMap(item => item.evidence.map(evidence => evidence.id));
  if (!unique(allEvidenceIds)) anomalies.push({ code: "EVIDENCE_ID_REUSED" });
  if (netPayments !== remittancePaid) anomalies.push({ code: "REMITTANCE_LEDGER_MISMATCH", expected_minor: remittancePaid, observed_minor: netPayments });
  const deductionTotal = sum(normalizedDeductions.map(item => item.amount_minor));
  if (remittancePaid + deductionTotal !== total) anomalies.push({ code: "REMITTANCE_TOTAL_MISMATCH", expected_minor: total, observed_minor: remittancePaid + deductionTotal });
  const accepted = normalizedDeductions.filter(item => item.status === "accepted");
  const acceptedCreditIds = accepted.map(item => item.credit_entry_id);
  if (!unique(acceptedCreditIds)) anomalies.push({ code: "CREDIT_ENTRY_REUSED" });
  for (const deduction of accepted) {
    const credit = ledger.byId.get(deduction.credit_entry_id);
    if (!credit || credit.kind !== "credit" || credit.status !== "posted" || credit.amount_minor !== deduction.amount_minor) {
      anomalies.push({ code: "ACCEPTED_DEDUCTION_CREDIT_MISMATCH", deduction_id: deduction.id, credit_entry_id: deduction.credit_entry_id });
    }
    if (deduction.evidence.length === 0) anomalies.push({ code: "ACCEPTED_DEDUCTION_WITHOUT_EVIDENCE", deduction_id: deduction.id });
    if (deduction.evidence.some(item => item.verification_status !== "verified")) anomalies.push({ code: "ACCEPTED_DEDUCTION_WITH_UNVERIFIED_EVIDENCE", deduction_id: deduction.id });
  }
  const linkedCredits = new Set(acceptedCreditIds);
  for (const credit of creditOriginals) {
    if (!linkedCredits.has(credit.id)) anomalies.push({ code: "UNALLOCATED_CREDIT", credit_entry_id: credit.id });
  }
  for (const deduction of normalizedDeductions) {
    const polarities = new Set(deduction.evidence.map(item => item.polarity));
    if (deduction.status === "pending") anomalies.push({ code: "UNRESOLVED_DEDUCTION", deduction_id: deduction.id });
    if (polarities.has("supporting") && polarities.has("contradicting")) {
      anomalies.push({ code: "CONFLICTING_EVIDENCE", deduction_id: deduction.id });
    }
    if (deduction.status !== "pending" && deduction.evidence.length === 0) anomalies.push({ code: "DECISION_WITHOUT_EVIDENCE", deduction_id: deduction.id });
    for (const item of deduction.evidence) {
      if (item.verification_status === "unverified") anomalies.push({ code: "UNVERIFIED_EVIDENCE", deduction_id: deduction.id, evidence_id: item.id });
      if (item.verification_status === "conflicted") anomalies.push({ code: "CONFLICTED_EVIDENCE_SOURCE", deduction_id: deduction.id, evidence_id: item.id });
    }
  }
  const balanceDue = total - netPayments - netCredits;
  if (balanceDue < 0) anomalies.push({ code: "OVER_CREDITED_OR_OVERPAID", balance_minor: balanceDue });
  if (balanceDue > 0) anomalies.push({ code: "BALANCE_REMAINS", balance_minor: balanceDue });
  if (ledger.entries.some(item => item.status === "pending")) anomalies.push({ code: "PENDING_LEDGER_ENTRY" });

  const blocking = anomalies.length > 0;
  const status = !blocking && balanceDue === 0 ? "closed" : anomalies.some(item => item.code === "CONFLICTING_EVIDENCE" || item.code === "UNRESOLVED_DEDUCTION" || item.code.includes("MISMATCH")) ? "needs_review" : "open";
  return {
    case_id: "freight-dispute:" + invoiceId + ":" + remittanceId,
    status,
    can_close: status === "closed",
    invoice: normalizedInvoice,
    remittance: { id: remittanceId, paid_minor: remittancePaid, deductions_minor: deductionTotal },
    ledger: { net_payments_minor: netPayments, net_credits_minor: netCredits },
    balance_due_minor: balanceDue,
    short_paid_minor: Math.max(0, total - netPayments),
    deductions: normalizedDeductions,
    anomalies,
    evaluated_at: new Date(now).toISOString(),
    closure_rule: "Close only when remittance arithmetic, posted ledger entries, accepted deduction credits, independently attested source evidence and the invoice balance all reconcile. The caller must obtain verification attestations from a trusted source adapter; caller-supplied model output is not an attestation."
  };
}
