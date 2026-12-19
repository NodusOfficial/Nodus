// Independent Commercial Assurance Core.
// Deterministic, model-free analysis of normalized financial and operational records.
// Findings are hypotheses about record state, not audit opinions or proof of recoverability.
const DAY = 86_400_000;
const MAX_RECORDS = 50_000;
const text = (v, max = 240) => typeof v === "string" ? v.trim().slice(0, max) : "";
const time = v => { const n = typeof v === "string" ? Date.parse(v) : NaN; return Number.isFinite(n) ? n : null; };
const money = v => v === null || v === undefined || v === "" ? null : Number(v);
const currency = v => { const c = text(v, 3).toUpperCase(); return /^[A-Z]{3}$/.test(c) ? c : null; };
const round = n => Math.round((n + Number.EPSILON) * 100) / 100;
const daysBetween = (a, b) => Math.floor((a - b) / DAY);
const id = (v, kind) => text(v, 120) || null;

function records(value, name) {
  if (!Array.isArray(value)) throw new Error(name + " must be an array");
  if (value.length > MAX_RECORDS) throw new Error(name + " exceeds the 50,000-record analysis limit");
  return value;
}
function addFinding(findings, item) {
  findings.push({
    id: item.id, category: item.category, severity: item.severity,
    priority_score: item.priority_score, title: item.title,
    summary: item.summary, financial_exposure: item.financial_exposure ?? null,
    currency: item.currency ?? null, evidence: item.evidence,
    calculation: item.calculation ?? null, recommended_resolution: item.recommended_resolution,
    verification_required: item.verification_required,
    status: "open", requires_human_review: true
  });
}
function severity(score) { return score >= 85 ? "critical" : score >= 65 ? "high" : score >= 40 ? "medium" : "low"; }

/**
 * @param {object} input normalized workspace records
 * @param {string} input.workspaceId tenant/workspace identifier
 * @param {Array} input.invoices invoice records
 * @param {Array} input.payments payment records
 * @param {Array} input.contracts contract records
 * @param {Array} input.commitments operational commitments
 * @param {Date|string} input.now fixed analysis timestamp
 * @param {number} input.renewalWindowDays renewal look-ahead window (default 90)
 */
export function runCommercialAssurance(input = {}) {
  const workspaceId = text(input.workspaceId, 160);
  if (!workspaceId) throw new Error("workspaceId is required");
  const at = input.now instanceof Date ? input.now : new Date(input.now ?? Date.now());
  if (!Number.isFinite(at.getTime())) throw new Error("A valid analysis timestamp is required");
  const invoices = records(input.invoices ?? [], "invoices");
  const payments = records(input.payments ?? [], "payments");
  const contracts = records(input.contracts ?? [], "contracts");
  const commitments = records(input.commitments ?? [], "commitments");
  const renewalWindowDays = Math.max(7, Math.min(365, Number.isInteger(input.renewalWindowDays) ? input.renewalWindowDays : 90));
  const findings = [], diagnostics = [], invoiceById = new Map(), paymentTotals = new Map(), invoiceKeys = new Map();
  const totals = { invoices_received: invoices.length, payments_received: payments.length, contracts_received: contracts.length, commitments_received: commitments.length, overdue_invoice_count: 0, overdue_commitment_count: 0, renewal_exposure_count: 0, duplicate_invoice_count: 0, unallocated_payment_count: 0, invalid_record_count: 0 };
  const exposure = { overdue_receivables_by_currency: {}, renewal_value_by_currency: {}, unallocated_payments_by_currency: {} };
  const addAmount = (map, code, value) => { if (code && Number.isFinite(value)) map[code] = round((map[code] || 0) + value); };
  const invalid = (kind, recordId, reason) => {
    totals.invalid_record_count++;
    diagnostics.push({ code: "invalid_" + kind, record_id: recordId || null, reason, severity: "medium" });
  };

  for (const invoice of invoices) {
    const invoiceId = id(invoice?.id, "invoice");
    const amount = money(invoice?.amount), code = currency(invoice?.currency);
    const due = time(invoice?.due_at), issued = time(invoice?.issued_at);
    if (!invoiceId || !Number.isFinite(amount) || amount < 0 || !code || due === null || issued === null) {
      invalid("invoice", invoiceId, "Requires id, non-negative amount, ISO currency, issued_at and due_at");
      continue;
    }
    if (invoiceById.has(invoiceId)) { invalid("invoice", invoiceId, "Duplicate invoice id"); continue; }
    invoiceById.set(invoiceId, { invoice, amount, code, due, issued });
    const key = [id(invoice.customer_id, "customer") || "unknown", text(invoice.number, 100), code].join("|");
    if (text(invoice.number, 100)) {
      const previous = invoiceKeys.get(key);
      if (previous) {
        totals.duplicate_invoice_count++;
        addFinding(findings, {
          id: "duplicate-invoice:" + invoiceId, category: "duplicate_billing", severity: "high", priority_score: 78,
          title: "Potential duplicate invoice", summary: "Invoice " + text(invoice.number, 100) + " shares its customer, number and currency with another record.",
          financial_exposure: amount, currency: code, evidence: [{ record_type: "invoice", record_id: previous }, { record_type: "invoice", record_id: invoiceId }],
          calculation: { matching_key: key, duplicate_records: 2 },
          recommended_resolution: "Compare the source invoices and ledger entries; void or correct only after authorised review.",
          verification_required: "Confirm the original invoice documents and accounting entries."
        });
      } else invoiceKeys.set(key, invoiceId);
    }
  }

  for (const payment of payments) {
    const paymentId = id(payment?.id, "payment"), invoiceId = id(payment?.invoice_id, "invoice");
    const amount = money(payment?.amount), code = currency(payment?.currency);
    if (!paymentId || !Number.isFinite(amount) || amount <= 0 || !code || time(payment?.received_at) === null) {
      invalid("payment", paymentId, "Requires id, positive amount, ISO currency and received_at");
      continue;
    }
    const invoiceRecord = invoiceId ? invoiceById.get(invoiceId) : null;
    if (!invoiceRecord || invoiceRecord.code !== code) {
      totals.unallocated_payment_count++;
      addAmount(exposure.unallocated_payments_by_currency, code, amount);
      addFinding(findings, {
        id: "unallocated-payment:" + paymentId, category: "unallocated_cash", severity: "high", priority_score: 72,
        title: "Payment is not matched to a valid invoice", summary: "A payment record cannot be reconciled to a supplied invoice in the same currency.",
        financial_exposure: amount, currency: code, evidence: [{ record_type: "payment", record_id: paymentId }, ...(invoiceId ? [{ record_type: "invoice_reference", record_id: invoiceId }] : [])],
        calculation: { payment_amount: amount, payment_currency: code, referenced_invoice_found: !!invoiceRecord },
        recommended_resolution: "Match the receipt against bank remittance and the accounts-receivable ledger; investigate unapplied cash.",
        verification_required: "Confirm bank receipt, payer identity, invoice allocation and accounting posting."
      });
      continue;
    }
    paymentTotals.set(invoiceId, (paymentTotals.get(invoiceId) || 0) + amount);
  }

  for (const [invoiceId, item] of invoiceById) {
    const { invoice, amount, code, due } = item;
    const paid = round(paymentTotals.get(invoiceId) || 0);
    const outstanding = round(Math.max(0, amount - paid));
    const overpaid = round(Math.max(0, paid - amount));
    if (overpaid > 0) {
      addFinding(findings, {
        id: "invoice-overpayment:" + invoiceId, category: "payment_reconciliation", severity: "high", priority_score: 75,
        title: "Payments exceed invoice amount", summary: "Recorded payments exceed the invoice face value; this may reflect a duplicate receipt, credit or allocation error.",
        financial_exposure: overpaid, currency: code, evidence: [{ record_type: "invoice", record_id: invoiceId }],
        calculation: { invoice_amount: amount, payments_matched: paid, excess: overpaid },
        recommended_resolution: "Reconcile all receipts, credits and ledger allocations before issuing a refund or changing balances.",
        verification_required: "Confirm bank statements, credit notes and ledger postings."
      });
    }
    if (outstanding > 0 && due < at.getTime() && !["void", "cancelled", "paid"].includes(text(invoice.status, 30).toLowerCase())) {
      const overdueDays = daysBetween(at.getTime(), due);
      const score = Math.min(99, 60 + Math.min(30, overdueDays));
      totals.overdue_invoice_count++;
      addAmount(exposure.overdue_receivables_by_currency, code, outstanding);
      addFinding(findings, {
        id: "overdue-invoice:" + invoiceId, category: "overdue_receivable", severity: severity(score), priority_score: score,
        title: "Overdue receivable", summary: "Invoice " + text(invoice.number || invoiceId, 100) + " has an outstanding recorded balance and is " + overdueDays + " day(s) past due.",
        financial_exposure: outstanding, currency: code, evidence: [{ record_type: "invoice", record_id: invoiceId }, ...payments.filter(p => p.invoice_id === invoiceId).map(p => ({ record_type: "payment", record_id: id(p.id, "payment") }))],
        calculation: { invoice_amount: amount, matched_payments: paid, outstanding_balance: outstanding, overdue_days: overdueDays },
        recommended_resolution: "Verify the balance and customer status, then assign an owner and follow the firm's approved collection process.",
        verification_required: "Confirm invoice validity, receipt status, credits, disputes and customer communications."
      });
    }
  }

  for (const contract of contracts) {
    const contractId = id(contract?.id, "contract"), renewal = time(contract?.renewal_at);
    const notice = contract?.notice_deadline_at ? time(contract.notice_deadline_at) : null;
    const value = contract?.annual_value == null ? null : money(contract.annual_value), code = currency(contract?.currency);
    if (!contractId || renewal === null || (value !== null && (!Number.isFinite(value) || value < 0)) || (value !== null && !code) || (contract?.notice_deadline_at && notice === null)) {
      invalid("contract", contractId, "Requires id and renewal_at; annual_value, currency and notice_deadline_at must be valid when supplied");
      continue;
    }
    const daysToRenewal = daysBetween(renewal, at.getTime());
    const noticeDue = notice !== null && notice <= at.getTime();
    if (daysToRenewal >= 0 && daysToRenewal <= renewalWindowDays && !["terminated", "expired"].includes(text(contract.status, 30).toLowerCase())) {
      totals.renewal_exposure_count++;
      if (value !== null) addAmount(exposure.renewal_value_by_currency, code, value);
      const score = noticeDue ? 92 : daysToRenewal <= 30 ? 82 : 62;
      addFinding(findings, {
        id: "renewal-window:" + contractId, category: "renewal_risk", severity: severity(score), priority_score: score,
        title: noticeDue ? "Contract renewal notice deadline passed" : "Contract renewal requires attention",
        summary: "The contract renews in " + daysToRenewal + " day(s)" + (noticeDue ? "; the recorded notice deadline has passed." : "."),
        financial_exposure: value, currency: code, evidence: [{ record_type: "contract", record_id: contractId }],
        calculation: { days_to_renewal: daysToRenewal, notice_deadline: contract.notice_deadline_at || null, notice_deadline_passed: noticeDue },
        recommended_resolution: "Review the executed agreement, renewal terms and customer health; assign a renewal owner and document the decision.",
        verification_required: "Confirm the signed contract, notice mechanics, renewal status and current commercial value."
      });
    }
  }

  for (const commitment of commitments) {
    const commitmentId = id(commitment?.id, "commitment"), due = time(commitment?.due_at);
    if (!commitmentId || due === null) { invalid("commitment", commitmentId, "Requires id and valid due_at"); continue; }
    if (due < at.getTime() && !["completed", "verified", "cancelled"].includes(text(commitment.status, 30).toLowerCase())) {
      const overdueDays = daysBetween(at.getTime(), due);
      const value = commitment.value_amount == null ? null : money(commitment.value_amount);
      const code = value === null ? null : currency(commitment.currency);
      if (value !== null && (!Number.isFinite(value) || value < 0 || !code)) { invalid("commitment", commitmentId, "Invalid value_amount or currency"); continue; }
      totals.overdue_commitment_count++;
      const score = Math.min(96, 55 + Math.min(41, overdueDays));
      addFinding(findings, {
        id: "overdue-commitment:" + commitmentId, category: "commitment_breach", severity: severity(score), priority_score: score,
        title: "Overdue business commitment", summary: text(commitment.title, 180) || "A recorded commitment is past its due date and is not marked complete.",
        financial_exposure: value, currency: code, evidence: [{ record_type: "commitment", record_id: commitmentId }, ...(commitment.evidence_ref ? [{ record_type: "evidence", record_id: text(commitment.evidence_ref, 160) }] : [])],
        calculation: { overdue_days: overdueDays, status: text(commitment.status, 30) || "unspecified" },
        recommended_resolution: "Confirm the commitment remains valid, identify the accountable owner and agree a corrective action with the affected party.",
        verification_required: "Attach completion evidence and obtain the required business-owner confirmation."
      });
    }
  }

  findings.sort((a, b) => b.priority_score - a.priority_score || a.id.localeCompare(b.id));
  const countsByCategory = {};
  for (const finding of findings) countsByCategory[finding.category] = (countsByCategory[finding.category] || 0) + 1;
  return {
    version: "1.0.0", engine: "independent_commercial_assurance", workspace_id: workspaceId,
    generated_at: at.toISOString(), status: findings.length ? "exceptions_found" : (totals.invalid_record_count ? "data_quality_review" : "no_exceptions_detected"),
    summary: { ...totals, findings: findings.length, findings_by_category: countsByCategory, financial_exposure_by_currency: exposure },
    findings,
    diagnostics,
    methodology: {
      decision_mode: "deterministic_rules_and_arithmetic",
      external_language_model_required: false,
      evidence_policy: "Every finding references supplied record identifiers. Missing records are not inferred.",
      currency_policy: "Amounts are never summed or converted across currencies.",
      exposure_policy: "Exposure is a recorded balance or contract value, not guaranteed recoverable cash or realised loss.",
      verification_policy: "Findings are leads for authorised human review, not audit conclusions or permission to mutate financial records."
    }
  };
}
