const PLAYBOOKS = Object.freeze({
  business_work_assessment: {
    title: "Business objective review",
    requiredEvidence: ["The source that establishes the current situation", "The decision or outcome the owner needs to reach", "Constraints, accountable owner and relevant deadline"],
    successCriteria: ["Separate stated goals from evidence-backed facts", "Identify material unknowns and contradictions", "Propose reviewable next steps with an owner and verification method"],
    steps: [
      { key: "scope", title: "Define the decision", action: "Translate the request into a bounded decision, deliverable and constraints.", verify: "The requester or accountable owner confirms scope and success criteria." },
      { key: "evidence", title: "Assemble business evidence", action: "Collect only authorized records relevant to the objective and preserve each source.", verify: "Every factual field links to an accessible source; missing fields remain unknown." },
      { key: "review", title: "Review options and risks", action: "Compare evidence with the objective, surface risks and contradictions, and identify the responsible decision-maker.", verify: "Each finding is traceable to evidence or explicitly marked as an inference." },
      { key: "follow_through", title: "Prepare internal follow-through", action: "Propose a bounded task list and record the result after an authorized owner acts.", verify: "A task is marked complete only after a result is checked." }
    ]
  },
  customer_renewal_management: {
    title: "Customer renewal review",
    requiredEvidence: ["Customer and account identity", "Current signed contract or order form", "Renewal date, notice period and renewal terms", "Recent customer activity or health records", "Named renewal owner and approved next step"],
    successCriteria: ["Reconcile the renewal terms and dates against the signed source", "List risks and missing evidence without guessing", "Prepare an internal follow-up with a responsible owner"],
    steps: [
      { key: "account", title: "Confirm the account", action: "Match the customer identity across authorized customer and contract records.", verify: "The account key and source references agree." },
      { key: "terms", title: "Review renewal terms", action: "Extract the renewal date, notice window, term and value only from authoritative contract evidence.", verify: "Every extracted term has an exact quotation from the signed record and remains unverified until reviewed." },
      { key: "health", title: "Review customer signals", action: "Compare recent, dated customer activity and delivery evidence with the renewal timeline.", verify: "Signals retain their original source and timestamp; no unsupported health rating is added." },
      { key: "follow_through", title: "Prepare renewal follow-through", action: "Propose the next internal review or customer communication for owner approval.", verify: "The owner and authorization are recorded before any external communication." }
    ]
  },
  proposal_follow_through: {
    title: "Proposal follow-through",
    requiredEvidence: ["The exact proposal version sent", "Submission date and recipient", "Recorded buyer questions or decision criteria", "Any stated decision date", "Accountable follow-up owner"],
    successCriteria: ["Verify which proposal version and recipient are in scope", "Identify unanswered questions and dated next steps", "Prepare a communication for approval without sending it"],
    steps: [
      { key: "proposal", title: "Confirm proposal and recipient", action: "Match the proposal version to the sent record and intended recipient.", verify: "The sent version and recipient are supported by a source record." },
      { key: "criteria", title: "Review buyer requirements", action: "List explicit buyer questions, requirements and decision criteria from recorded correspondence.", verify: "Each item has a source reference; inferred preferences are labeled." },
      { key: "timing", title: "Check follow-up timing", action: "Compare recorded submission and decision dates with the approved follow-up policy.", verify: "Dates are source-backed and the policy version is identified." },
      { key: "draft", title: "Prepare an approval-ready follow-up", action: "Draft a concise response that addresses verified open points for an authorized owner to review.", verify: "No message is sent from guest mode; external sending requires separate authorization." }
    ]
  },
  delivery_commitment_management: {
    title: "Delivery commitment review",
    requiredEvidence: ["Signed statement of work or approved scope", "Acceptance criteria and milestone dates", "Current delivery status from the system of record", "Dependencies, blockers and approved scope changes", "Accountable delivery owner"],
    successCriteria: ["Compare reported delivery state with the approved scope and milestone evidence", "Keep blocked or conflicting commitments visible", "Propose an owner-led recovery action without changing the external commitment"],
    steps: [
      { key: "scope", title: "Confirm delivery scope", action: "Identify the signed scope, acceptance criteria and authorized changes.", verify: "Each in-scope item maps to an approved source." },
      { key: "milestones", title: "Reconcile milestones", action: "Compare due dates and completion evidence for each milestone.", verify: "Completion requires a checked artifact or an attributed user report." },
      { key: "dependencies", title: "Identify blockers and dependencies", action: "Map dependencies, owners and unresolved blockers from current delivery records.", verify: "A blocker is assigned only when a source names its owner." },
      { key: "recovery", title: "Prepare a recovery review", action: "Propose internal options for the delivery owner to review before any customer commitment changes.", verify: "External changes remain unexecuted until explicitly authorized and verified." }
    ]
  },
  operational_process: {
    title: "Operating process review",
    requiredEvidence: ["Current approved procedure or policy", "Observed process records or representative cases", "Process owner and participating roles", "Inputs, outputs and exception records", "Applicable controls or approval boundaries"],
    successCriteria: ["Distinguish documented process from observed behavior", "Locate evidence-backed gaps, handoffs and exceptions", "Recommend a controlled change and a way to verify it"],
    steps: [
      { key: "baseline", title: "Establish the process baseline", action: "Record the approved procedure, process owner, scope and revision date.", verify: "The procedure is current and its source is preserved." },
      { key: "observe", title: "Compare observed work", action: "Compare authorized case records with documented steps and capture exceptions.", verify: "Observations cite specific records and are not generalized beyond the sample." },
      { key: "controls", title: "Review handoffs and controls", action: "Check role boundaries, approval points, rework and exception handling.", verify: "Control gaps are tied to documented or observed evidence." },
      { key: "improve", title: "Prepare a controlled improvement", action: "Propose a small process change with an owner, review point and verification method.", verify: "No policy or production process is changed without its required approval." }
    ]
  }
});

const TYPES = new Set(Object.keys(PLAYBOOKS));
const bounded = (value, max) => typeof value === "string" ? value.trim().slice(0, max) : "";

function validatePlan(plan) {
  if (!plan || typeof plan !== "object" || !TYPES.has(plan.asset_type)) throw new Error("Invalid business playbook type.");
  if (!Array.isArray(plan.required_evidence) || !plan.required_evidence.length || !Array.isArray(plan.steps) || plan.steps.length < 3) throw new Error("Business playbook is incomplete.");
  for (const step of plan.steps) {
    if (!bounded(step.id, 120) || !bounded(step.action, 500) || !bounded(step.verification, 300) || !["awaiting_source_material", "ready_for_source_review"].includes(step.status)) throw new Error("Business playbook step failed validation.");
  }
  return plan;
}

export function buildBusinessPlaybook(assetType, { evidenceCount = 0 } = {}) {
  if (!TYPES.has(assetType)) throw new Error("Unsupported operational work category.");
  if (!Number.isInteger(evidenceCount) || evidenceCount < 0 || evidenceCount > 20) throw new Error("Evidence count is outside the supported range.");
  const definition = PLAYBOOKS[assetType];
  return validatePlan({
    schema_version: 1,
    asset_type: assetType,
    title: definition.title,
    state: "proposed",
    readiness: evidenceCount ? "source_review_required" : "awaiting_source_material",
    evidence_count: evidenceCount,
    required_evidence: [...definition.requiredEvidence],
    success_criteria: [...definition.successCriteria],
    steps: definition.steps.map((step, index) => ({
      id: assetType + ":" + step.key,
      sequence: index + 1,
      title: step.title,
      action: step.action,
      verification: step.verify,
      status: evidenceCount ? "ready_for_source_review" : "awaiting_source_material",
      external_action: false,
      authorization: "guest_internal_review_only"
    })),
    authorization_boundary: "This proposed plan has not executed a business action. Guest mode can create an internal task only after user approval; external-system changes and communications are unavailable."
  });
}
