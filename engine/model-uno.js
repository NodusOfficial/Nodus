import { buildCentralIntelligenceReview } from "./central-intelligence.js";

/**
 * NODUS Model Uno is the first-party, deterministic business-intelligence kernel.
 *
 * It is intentionally independent of hosted language-model inference for its
 * canonical decisions. It composes NODUS-owned business rules, evidence checks,
 * commitment logic and verification. It does not train a neural network, modify
 * its own production code, or claim to perform external actions.
 */
export const MODEL_UNO_VERSION = "0.1.0";

const LIMITATIONS = Object.freeze([
  "Reasoning is limited to the supported business domains and supplied workspace records.",
  "Missing integrations mean events outside the supplied records may be invisible.",
  "Priority scores are operational heuristics, not probabilities of winning deals.",
  "No external communication, CRM mutation, payment action or employee assignment is performed.",
  "Learning from outcomes is measurement and evaluation only; production rules are not self-modified."
]);

export function runModelUno(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Model Uno requires an input object.");
  }
  if (typeof input.workspaceId !== "string" || !input.workspaceId.trim()) {
    throw new Error("Model Uno requires workspaceId as an authenticated workspace identity.");
  }
  if (!Array.isArray(input.leads) || !Array.isArray(input.activities ?? [])) {
    throw new Error("Model Uno requires leads and activities arrays.");
  }

  const review = buildCentralIntelligenceReview(input);
  const { central, verification, businessTwin } = review;
  const actions = central.priority_actions.map(action => ({
    ...action,
    decision_state: "proposed_not_executed",
    authority: "human_approval_required",
    source_basis: Array.isArray(action.evidence) ? action.evidence : []
  }));

  const evidenceState = central.status === "insufficient_data"
    ? "insufficient"
    : central.metrics.verified_actions > 0
      ? "verified_findings_available"
      : central.metrics.candidate_actions > 0
        ? "candidate_findings_rejected"
        : "reviewed_no_exception_found";

  const modelUno = {
    name: "NODUS Model Uno",
    version: MODEL_UNO_VERSION,
    runtime: "first_party_deterministic_business_intelligence",
    generated_at: central.generated_at,
    workspace_id: input.workspaceId,
    status: central.status,
    evidence_state: evidenceState,
    independence: {
      canonical_decisions_require_external_language_model: false,
      external_model_inference_used: false,
      neural_network_training_performed: false,
      autonomous_self_modification_enabled: false
    },
    input_scope: {
      leads_received: input.leads.length,
      customer_activities_received: (input.activities ?? []).length,
      outcomes_received: Array.isArray(input.outcomes) ? input.outcomes.length : 0,
      business_profile_available: !!input.businessProfile
    },
    decision: {
      summary: central.executive_summary,
      candidate_count: central.metrics.candidate_actions,
      verified_count: central.metrics.verified_actions,
      rejected_count: central.metrics.rejected_actions,
      actions
    },
    evidence: {
      quality: central.evidence_quality,
      business_profile_status: businessTwin.business_context.profile_status,
      verification_policy: verification.policy,
      source_of_truth: "authenticated_workspace_records"
    },
    authority: {
      external_actions_performed: false,
      external_communications_enabled: false,
      external_record_mutations_enabled: false,
      human_approval_required: true,
      model_output_is_not_authority: true
    },
    limitations: [...LIMITATIONS]
  };

  return { ...review, model_uno: modelUno };
}
