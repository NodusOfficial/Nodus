import { runCommercialAssurance } from "./commercial-assurance.js";

const VERSION = "0.1.0";
const MAX_OPERATIONS = 5000;
const text = (value, max = 240) => typeof value === "string" ? value.trim().slice(0, max) : "";
const isoTime = value => {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error("A valid analysis timestamp is required");
  return date.toISOString();
};

const WORKERS = Object.freeze([
  { key: "receivables_reconciler", capabilities: ["invoice_payment_reconciliation", "balance_review", "cash_allocation_review"] },
  { key: "billing_integrity_specialist", capabilities: ["duplicate_invoice_review", "invoice_identity_review", "payment_excess_review"] },
  { key: "contract_monitor", capabilities: ["renewal_review", "notice_deadline_review"] },
  { key: "commitment_monitor", capabilities: ["commitment_status_review", "delivery_evidence_review"] },
  { key: "evidence_verifier", capabilities: ["source_reference_validation", "acceptance_criteria_validation"] }
]);

const TEMPLATES = Object.freeze({
  overdue_receivable: {
    capability: "invoice_payment_reconciliation",
    objective: "Establish the valid outstanding balance and assign an authorised collection next step.",
    steps: ["Reconcile the invoice against all available receipts, credits and adjustments.", "Check disputes, customer communications and payment status in the authoritative systems.", "Record the verified balance and assign an accountable owner and dated next action."],
    acceptance: ["Invoice identity is confirmed against the source ledger.", "Receipts, credits and adjustments are reconciled without cross-currency aggregation.", "A named owner and dated next action are recorded, or an explicit unresolved reason is retained."],
    authority: "Internal review and task preparation only. Customer contact, ledger changes, write-offs and payment actions require separate authorisation."
  },
  unallocated_cash: {
    capability: "cash_allocation_review",
    objective: "Identify the correct destination of an unallocated receipt without guessing its allocation.",
    steps: ["Inspect the payment reference and remittance evidence.", "Search the authorised receivables ledger for payer, amount, currency and reference matches.", "Prepare a proposed allocation with supporting evidence or retain the receipt as unresolved."],
    acceptance: ["Bank receipt and payer identity are confirmed.", "Any proposed invoice match is supported by source evidence.", "No allocation is posted without required approval."],
    authority: "Investigation and proposed allocation only. Posting or moving cash requires separate authorisation."
  },
  payment_reconciliation: {
    capability: "payment_excess_review",
    objective: "Resolve a payment-to-invoice mismatch or excess without changing the ledger prematurely.",
    steps: ["Reconcile all receipts, credits and adjustments for the invoice.", "Check for duplicate receipts, credit notes and allocation errors.", "Prepare a supported correction or refund recommendation for authorised review."],
    acceptance: ["All relevant receipt and credit records are accounted for.", "The excess or mismatch calculation is reproducible.", "No refund or ledger correction is executed without approval."],
    authority: "Analysis and recommendation only. Refunds and ledger changes require separate authorisation."
  },
  duplicate_billing: {
    capability: "duplicate_invoice_review",
    objective: "Determine whether matching invoice records represent duplicate billing or a legitimate repeat.",
    steps: ["Retrieve both original invoice documents and their ledger entries.", "Compare customer, invoice number, currency, issue date, line items and status.", "Record the conclusion and route any correction for authorised approval."],
    acceptance: ["Both source documents and ledger entries are inspected.", "The duplicate determination is supported by the source records.", "Neither invoice is voided or altered by this operation."],
    authority: "Comparison and recommendation only. Voiding or amending invoices requires separate authorisation."
  },
  renewal_risk: {
    capability: "renewal_review",
    objective: "Establish the contract renewal and notice position and assign an accountable decision.",
    steps: ["Retrieve and inspect the executed agreement and amendments.", "Confirm renewal date, notice mechanics, deadline and current contract status.", "Assign a renewal owner and record the decision deadline and evidence."],
    acceptance: ["The executed agreement or authoritative contract record is inspected.", "Renewal and notice dates are confirmed rather than assumed.", "An accountable owner and dated decision are recorded."],
    authority: "Review and internal planning only. Notices, amendments and termination require authorised legal or business approval."
  },
  commitment_breach: {
    capability: "commitment_status_review",
    objective: "Establish the current status of an overdue business commitment and agree a corrective action.",
    steps: ["Confirm the commitment, owner, due date and current status.", "Collect delivery evidence and relevant stakeholder communications.", "Record the verified status, corrective action, owner and revised date where approved."],
    acceptance: ["The commitment and accountable owner are confirmed.", "Completion or non-completion is supported by evidence.", "Any revised commitment is explicitly agreed and recorded."],
    authority: "Internal investigation and corrective-action preparation only. External promises or contractual changes require approval."
  }
});

function sourceInventory(input) {
  const inventory = new Map();
  for (const [kind, rows] of Object.entries({
    invoice: input.invoices, payment: input.payments, contract: input.contracts, commitment: input.commitments
  })) {
    for (const row of rows) {
      const id = text(row?.id, 120);
      if (!id) continue;
      const key = kind + ":" + id;
      if (inventory.has(key)) throw new Error("Duplicate source identifier: " + key);
      inventory.set(key, { record_type: kind, record_id: id });
    }
  }
  return inventory;
}

function resolveEvidence(finding, inventory) {
  return (finding.evidence || []).map(reference => {
    const type = text(reference.record_type, 40);
    const id = text(reference.record_id, 120);
    const key = type + ":" + id;
    const resolved = inventory.has(key);
    return {
      record_type: type,
      record_id: id,
      resolution: resolved ? "resolved" : "unresolved",
      note: resolved ? "Identifier exists in the supplied source set." :
        type === "invoice_reference" ? "Referenced invoice was not supplied; this absence is part of the exception." :
        "Source record was not present in the supplied source set."
    };
  });
}

function chooseWorker(capability) {
  const exact = WORKERS.find(worker => worker.capabilities.includes(capability));
  if (!exact) throw new Error("No worker registered for capability: " + capability);
  return exact.key;
}

function operationFor(finding, evidence) {
  const template = TEMPLATES[finding.category];
  if (!template) return null;
  const resolved = evidence.filter(item => item.resolution === "resolved");
  if (!resolved.length) return null;
  const id = "op:" + finding.id;
  return {
    id,
    source_finding_id: finding.id,
    category: finding.category,
    finding_title: finding.title,
    finding_summary: finding.summary,
    objective: template.objective,
    priority_score: finding.priority_score,
    severity: finding.severity,
    status: "awaiting_human_review",
    assigned_worker: chooseWorker(template.capability),
    required_capability: template.capability,
    inputs: evidence,
    preconditions: [
      "The workspace and source-record permissions have been confirmed by the host application.",
      "The cited source records remain available and current.",
      "An authorised operator owns the review before any consequential action."
    ],
    work_steps: template.steps,
    acceptance_criteria: template.acceptance,
    authority_boundary: template.authority,
    financial_exposure: finding.financial_exposure ?? null,
    currency: finding.currency ?? null,
    calculation: finding.calculation ?? null,
    proposed_resolution: finding.recommended_resolution,
    verification: {
      required: true,
      verifier: "evidence_verifier",
      checks: ["Every source reference is resolved or explicitly labelled unresolved.", "All acceptance criteria are addressed with evidence.", "No unauthorised external or ledger action is represented as completed."],
      status: "not_started"
    },
    created_at: null
  };
}

function verifyOperation(operation, inventory) {
  const resolved = operation.inputs.filter(item => item.resolution === "resolved");
  const invalid = resolved.filter(item => !inventory.has(item.record_type + ":" + item.record_id));
  const checks = [
    { key: "source_evidence_present", passed: resolved.length > 0 },
    { key: "source_references_resolve", passed: invalid.length === 0 },
    { key: "acceptance_criteria_defined", passed: operation.acceptance_criteria.length > 0 },
    { key: "authority_boundary_defined", passed: !!operation.authority_boundary },
    { key: "human_review_required", passed: operation.status === "awaiting_human_review" }
  ];
  return {
    status: checks.every(item => item.passed) ? "plan_valid" : "plan_rejected",
    checks,
    verified_at_plan_time: true,
    business_outcome_verified: false
  };
}

/**
 * Model-free operational intelligence kernel.
 *
 * It analyses normalized business records, converts supported exceptions into
 * bounded operation contracts, assigns deterministic specialist workers and
 * verifies that each plan is grounded in supplied source identifiers.
 *
 * It does not contact customers, mutate accounting records or claim that a
 * proposed operation has been executed. The host must enforce tenant access
 * and approval before any external action.
 */
export function runOperationalIntelligence(input = {}) {
  const workspaceId = text(input.workspaceId, 160);
  if (!workspaceId) throw new Error("workspaceId is required");
  const generatedAt = isoTime(input.now ?? new Date());
  const rows = (value, key) => {
    if (value === undefined) return [];
    if (!Array.isArray(value)) throw new Error(key + " must be an array");
    return value;
  };
  const records = {
    workspaceId,
    invoices: rows(input.invoices, "invoices"),
    payments: rows(input.payments, "payments"),
    contracts: rows(input.contracts, "contracts"),
    commitments: rows(input.commitments, "commitments")
  };
  const inventory = sourceInventory(records);
  const assurance = runCommercialAssurance({ ...records, now: generatedAt });
  const operations = [];
  const unsupported = [];
  for (const finding of assurance.findings) {
    const evidence = resolveEvidence(finding, inventory);
    const operation = operationFor(finding, evidence);
    if (!operation) {
      unsupported.push({ finding_id: finding.id, reason: "No registered operation template or no resolvable source record." });
      continue;
    }
    operation.created_at = generatedAt;
    operation.verification_result = verifyOperation(operation, inventory);
    if (operation.verification_result.status === "plan_valid") operations.push(operation);
    else unsupported.push({ finding_id: finding.id, reason: "Operation plan failed structural verification." });
  }
  if (operations.length > MAX_OPERATIONS) throw new Error("Operation count exceeds the configured limit");
  operations.sort((a, b) => b.priority_score - a.priority_score || a.id.localeCompare(b.id));
  const counts = {};
  for (const operation of operations) counts[operation.category] = (counts[operation.category] || 0) + 1;
  return {
    version: VERSION,
    engine: "vishn_model_free_operational_kernel",
    model_dependency: "none",
    model_calls: 0,
    workspace_id: workspaceId,
    generated_at: generatedAt,
    status: assurance.status,
    objective: text(input.objective, 1200) || "Identify and prepare the highest-priority financial and contractual operations.",
    business_state: {
      source_counts: {
        invoices: records.invoices.length,
        payments: records.payments.length,
        contracts: records.contracts.length,
        commitments: records.commitments.length
      },
      assurance_summary: assurance.summary,
      diagnostics: assurance.diagnostics
    },
    operations,
    operation_summary: {
      planned: operations.length,
      awaiting_human_review: operations.length,
      verified_plans: operations.filter(item => item.verification_result.status === "plan_valid").length,
      business_outcomes_verified: 0,
      unsupported_findings: unsupported.length,
      by_category: counts
    },
    unsupported_findings: unsupported,
    execution_boundary: {
      external_actions_executed: false,
      financial_records_mutated: false,
      customer_contacted: false,
      human_approval_required: true,
      statement: "The kernel creates and verifies operation plans. It does not claim execution or business resolution."
    }
  };
}

export const operationalWorkerRegistry = WORKERS;
export const operationalTemplates = TEMPLATES;
