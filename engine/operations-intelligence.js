import { runCommercialAssurance } from "./commercial-assurance.js";

const AGENT_BY_CATEGORY = Object.freeze({
  overdue_receivable: "receivables",
  unallocated_cash: "reconciliation",
  duplicate_billing: "reconciliation",
  payment_reconciliation: "reconciliation",
  renewal_risk: "renewals",
  commitment_breach: "commitments"
});

const AGENTS = Object.freeze([
  { id:"receivables", name:"Receivables specialist", scope:["overdue_receivable"], objective:"Identify overdue recorded balances and prepare evidence-led collection review." },
  { id:"reconciliation", name:"Payment reconciliation specialist", scope:["unallocated_cash","duplicate_billing","payment_reconciliation"], objective:"Identify unmatched receipts, possible duplicate billing and payment allocation exceptions." },
  { id:"renewals", name:"Contract renewal specialist", scope:["renewal_risk"], objective:"Identify approaching contract renewals and notice-window exceptions." },
  { id:"commitments", name:"Commitment specialist", scope:["commitment_breach"], objective:"Identify overdue operational commitments and the evidence needed to resolve them." }
]);

function indexRecords(records) {
  return new Map((Array.isArray(records) ? records : [])
    .filter(record => record && record.id !== undefined && record.id !== null && String(record.id).trim())
    .map(record => [String(record.id), record]));
}

function verifyFinding(finding, indexes) {
  const failures = [];
  const unresolved = [];
  if (!Array.isArray(finding.evidence) || finding.evidence.length === 0) failures.push("missing_evidence");
  for (const ref of finding.evidence || []) {
    const kind = String(ref.record_type || "");
    const recordId = String(ref.record_id || "");
    if (!recordId) { failures.push("empty_evidence_reference"); continue; }
    if (kind === "invoice_reference") {
      const paymentExists = [...indexes.payments.values()].some(payment => String(payment.invoice_id || "") === recordId);
      if (!paymentExists) failures.push("unresolved_reference_without_source_payment");
      continue;
    }
    if (kind === "evidence") {
      unresolved.push("external_evidence_not_supplied:" + recordId);
      continue;
    }
    const index = indexes[kind === "invoice" ? "invoices" : kind === "payment" ? "payments" : kind === "contract" ? "contracts" : kind === "commitment" ? "commitments" : "unknown"];
    if (!index || !index.has(recordId)) failures.push("unknown_" + kind + "_reference");
  }
  if (!Number.isFinite(Number(finding.priority_score))) failures.push("invalid_priority_score");
  if (finding.financial_exposure !== null && finding.financial_exposure !== undefined) {
    if (!Number.isFinite(Number(finding.financial_exposure)) || Number(finding.financial_exposure) < 0) failures.push("invalid_financial_exposure");
    if (!/^[A-Z]{3}$/.test(String(finding.currency || ""))) failures.push("missing_exposure_currency");
  }
  return { status: failures.length ? "rejected" : unresolved.length ? "needs_review" : "verified", failures, unresolved, evidence_references_checked:(finding.evidence || []).length };
}

/**
 * Model-independent operational intelligence for financial and business records.
 * Specialist agents are deterministic domain modules selected by finding category.
 * They cannot mutate source records, send communications or authorise transactions.
 */
export function runOperationsIntelligence(input = {}) {
  const assurance = runCommercialAssurance(input);
  const indexes = {
    invoices:indexRecords(input.invoices),
    payments:indexRecords(input.payments),
    contracts:indexRecords(input.contracts),
    commitments:indexRecords(input.commitments)
  };
  const findingsByAgent = new Map(AGENTS.map(agent => [agent.id, []]));
  const unassigned = [];
  for (const finding of assurance.findings) {
    const agentId = AGENT_BY_CATEGORY[finding.category];
    if (!agentId) { unassigned.push(finding); continue; }
    findingsByAgent.get(agentId).push(finding);
  }

  const agentRuns = AGENTS.map(agent => {
    const assigned = findingsByAgent.get(agent.id);
    const verified = assigned.map(finding => ({
      ...finding,
      verification: verifyFinding(finding, indexes)
    }));
    return {
      agent_id:agent.id,
      name:agent.name,
      objective:agent.objective,
      status:assigned.length ? "completed" : "not_required",
      findings:verified,
      verified_count:verified.filter(item => item.verification.status === "verified").length,
      rejected_count:verified.filter(item => item.verification.status === "rejected").length
    };
  });

  const findings = agentRuns.flatMap(run => run.findings)
    .sort((a,b) => b.priority_score-a.priority_score || a.id.localeCompare(b.id));
  const rejected = findings.filter(item => item.verification.status === "rejected");
  const accepted = findings.filter(item => item.verification.status === "verified");
  const pending = findings.filter(item => item.verification.status === "needs_review");
  return {
    version:"1.0.0",
    system:"vishn_operations",
    generated_at:assurance.generated_at,
    workspace_id:assurance.workspace_id,
    status:rejected.length || pending.length ? "review_required" : assurance.status,
    summary:{
      ...assurance.summary,
      agents_available:AGENTS.length,
      agents_activated:agentRuns.filter(run=>run.status==="completed").length,
      findings_routed:findings.length,
      findings_verified:accepted.length,
      findings_rejected:rejected.length,
      findings_pending_review:pending.length,
      unassigned_findings:unassigned.length
    },
    agents:agentRuns,
    findings,
    diagnostics:assurance.diagnostics,
    unassigned_findings:unassigned.map(item=>({id:item.id,category:item.category})),
    operating_limits:{
      model_dependency:false,
      external_model_calls:0,
      source_records_mutated:false,
      payments_initiated:false,
      customer_messages_sent:false,
      human_review_required:true,
      financial_findings_are_audit_opinions:false,
      exposure_is_guaranteed_recovery:false
    },
    methodology:{
      orchestration:"category-routed deterministic specialist agents",
      source_of_truth:"supplied business records",
      verification:"source identifier, evidence presence, numeric and currency checks",
      abstention:"unknown finding categories remain unassigned; invalid evidence is rejected",
      currency:"no cross-currency aggregation or conversion",
      execution:"analysis and review preparation only; no external side effects"
    }
  };
}

export const OPERATIONS_AGENT_DEFINITIONS = AGENTS;
