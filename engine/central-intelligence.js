import { analyzeSalesPipeline } from "./sales-agent.js";
import { analyzeCommercialSystem } from "./commercial-intelligence.js";
import { buildBusinessTwin } from "./business-twin.js";
import { verifySalesProposals } from "./recommendation-verifier.js";
import { buildRevenueForecast } from "./revenue-forecast.js";
import { buildRevenueOutcomeSummary } from "./revenue-outcomes.js";

const MAX_OBJECTIVE_LENGTH = 1200;

function classifyObjective(value) {
  const text = value.toLowerCase();
  if (/\b(overdue|follow[ -]?up|next step|stalled|inactiv|momentum)\b/.test(text)) return "follow_up_integrity";
  if (/\b(revenue|pipeline|deal|opportunit|forecast|conversion)\b/.test(text)) return "revenue_pipeline";
  if (/\b(customer|client|account|relationship|retention)\b/.test(text)) return "customer_continuity";
  if (/\b(data|quality|missing|incomplete|duplicate|currency)\b/.test(text)) return "data_quality";
  return "general_operations";
}

function priorityLabel(score) {
  return score >= 70 ? "urgent" : score >= 45 ? "high" : score >= 20 ? "normal" : "low";
}

/**
 * Run the deterministic Central Intelligence operating loop.
 * Inputs must already be loaded through the authenticated workspace scope.
 * This function is read-only and has no external side effects.
 */
export function buildCentralIntelligenceReview({
  workspaceId,
  objective = "Review revenue operations and identify the most important evidence-backed next actions.",
  leads = [],
  activities = [],
  outcomes = [],
  recommendationFeedback = [],
  businessProfile = null,
  now = new Date(),
  staleAfterDays = 7
} = {}) {
  if (typeof workspaceId !== "string" || !workspaceId.trim()) throw new Error("workspaceId is required");
  if (!Array.isArray(leads) || !Array.isArray(activities)) throw new Error("leads and activities must be arrays");
  const requestedObjective = typeof objective === "string" ? objective.trim() : "";
  if (!requestedObjective || requestedObjective.length > MAX_OBJECTIVE_LENGTH) {
    throw new Error("A non-empty objective of at most 1,200 characters is required");
  }
  const timestamp = now instanceof Date ? now : new Date(now);
  if (!Number.isFinite(timestamp.getTime())) throw new Error("A valid analysis timestamp is required");

  const businessTwin = buildBusinessTwin({ workspaceId, leads, activities, businessProfile, now: timestamp, staleAfterDays });
  const commercial = analyzeCommercialSystem({ workspaceId, leads, activities, now: timestamp, staleAfterDays });
  const sales = analyzeSalesPipeline({
    tenantId: workspaceId, leads, activities, now: timestamp,
    policy: { stale_after_days: staleAfterDays }, feedback: recommendationFeedback
  });
  const verification = verifySalesProposals({
    proposals: sales.proposals, leads, activities, now: timestamp, staleAfterDays
  });
  const forecast = buildRevenueForecast(commercial.summary);
  const outcomeSummary = buildRevenueOutcomeSummary(outcomes);
  const focus = classifyObjective(requestedObjective);
  const activeCount = Number(commercial.summary?.active_opportunities ?? sales.summary.active_leads_reviewed ?? 0);
  const flaggedCount = Number(commercial.summary?.flagged_opportunities ?? 0);
  const verifiedCount = verification.verified.length;
  const rejectedCount = verification.rejected.length;

  let status = "review_ready";
  let executiveSummary = "Vishn AI completed the operating review. No recommendation passed independent verification.";
  if (leads.length === 0) {
    status = "insufficient_data";
    executiveSummary = "No opportunities are recorded in this workspace. Import or add authorised pipeline records before Vishn AI can identify revenue-operation priorities.";
  } else if (verifiedCount > 0) {
    executiveSummary = "Vishn AI reviewed " + activeCount + " active opportunities and independently verified " +
      verifiedCount + " operational recommendation(s). Highest priority: " + verification.verified[0].title +
      ". Review the source evidence before approving an internal task.";
  } else if (sales.proposals.length > 0) {
    status = "no_verified_actions";
    executiveSummary = "Vishn AI identified " + sales.proposals.length +
      " candidate issue(s), but none passed independent verification. No action was promoted.";
  } else {
    executiveSummary = "Vishn AI reviewed " + activeCount +
      " active opportunities. No operational exception met the current deterministic rules.";
  }

  const trace = [
    { stage: "business_memory", status: "complete", records: leads.length + activities.length, detail: "Built a workspace-scoped business snapshot from the customer-entered operating profile, pipeline and activity history." },
    { stage: "opportunity_and_risk", status: "complete", findings: flaggedCount, detail: "Evaluated pipeline activity, follow-up integrity, missing next steps and data-quality signals." },
    { stage: "recommendation", status: "complete", proposed: sales.proposals.length, detail: "Generated deterministic internal-action proposals; no customer message drafts were created." },
    { stage: "independent_verification", status: "complete", verified: verifiedCount, rejected: rejectedCount, detail: "Rechecked candidate recommendations against the supplied source records." },
    { stage: "delivery", status, published: verifiedCount, detail: "Returned a reviewable operating brief. This analysis did not execute external actions." }
  ];

  const priorityActions = verification.verified.map(item => ({
    id: item.id, lead_id: item.lead_id, title: item.title, reason: item.reason,
    priority: priorityLabel(item.priority_score), priority_score: item.priority_score,
    evidence: item.verification.evidence, observed: item.verification.observed,
    next_step: item.verification.expected_outcome,
    requires_human_approval: true, execution: "internal_task_only"
  }));

  const central = {
    version: "1.0.0", generated_at: timestamp.toISOString(), status,
    objective: { text: requestedObjective, focus },
    business_context: businessTwin.business_context,
    executive_summary: executiveSummary,
    metrics: {
      business_profile_status: businessTwin.business_context.profile_status,
      business_profile_fields_populated: businessTwin.business_context.populated_fields,
      records_received: leads.length, customer_activities_received: activities.length,
      active_opportunities: activeCount, flagged_opportunities: flaggedCount,
      candidate_actions: sales.proposals.length, verified_actions: verifiedCount,
      rejected_actions: rejectedCount
    },
    priority_actions: priorityActions, trace,
    outcome_feedback: outcomeSummary,
    evidence_quality: {
      status: businessTwin.evidence_quality?.status ?? "review_available",
      anomaly_count: Array.isArray(businessTwin.anomalies) ? businessTwin.anomalies.length : 0,
      commercial_diagnostics: commercial.diagnostics ?? []
    },
    forecast,
    guardrails: {
      workspace_scope: workspaceId, source_of_truth: "authorised_workspace_records",
      customer_message_generation: false, external_communications: false,
      external_record_mutations: false, irreversible_actions: false,
      human_approval_required: true, model_output_is_authoritative: false
    }
  };

  return { central, businessTwin, commercial, sales, verification, forecast, outcomeSummary };
}

export function runCentralIntelligence(input = {}) {
  return buildCentralIntelligenceReview(input).central;
}
