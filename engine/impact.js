// NODUS Impact Intelligence — deterministic, model-independent decision support.
// Exposure is not benefit. Only verified before/after observations count as realised impact.
const PRIORITY_WEIGHT = Object.freeze({ critical: 1, high: 0.8, normal: 0.5, low: 0.2 });
const DAY = 86_400_000;

function finiteNonNegative(value, name) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw new Error(name + " must be a finite non-negative number.");
  return n;
}

function timestamp(value, name) {
  const n = Date.parse(value);
  if (!value || !Number.isFinite(n)) throw new Error(name + " must be a valid timestamp.");
  return n;
}

/**
 * Scores the need for review, not probability of winning or collecting money.
 * All components and their weights are returned so a buyer can inspect the decision.
 */
export function assessCommitmentImpact(commitment = {}, evidence = [], now = new Date()) {
  if (!Array.isArray(evidence)) throw new Error("evidence must be an array.");
  const at = now instanceof Date ? now.getTime() : timestamp(now, "now");
  if (!Number.isFinite(at)) throw new Error("now must be a valid timestamp.");
  const status = String(commitment.status || "created");
  const open = !["verified", "cancelled"].includes(status);
  const deadline = commitment.deadline ? timestamp(commitment.deadline, "deadline") : null;
  const overdueDays = open && deadline !== null && deadline < at
    ? Math.floor((at - deadline) / DAY) : 0;
  const contradictions = evidence.filter(x => x?.evidence_type === "contradicting").length;
  const supporting = evidence.filter(x => ["source", "supporting"].includes(x?.evidence_type)).length;
  const priority = PRIORITY_WEIGHT[String(commitment.priority || "normal")] ?? PRIORITY_WEIGHT.normal;
  const overdueScore = Math.min(35, overdueDays * 5);
  const priorityScore = Math.round(priority * 20);
  const contradictionScore = contradictions ? 25 : 0;
  const missingOwnerScore = commitment.owner ? 0 : 10;
  const missingDeadlineScore = open && !deadline ? 5 : 0;
  const rawScore = overdueScore + priorityScore + contradictionScore + missingOwnerScore + missingDeadlineScore;
  const score = Math.min(100, rawScore);
  const value = commitment.value_amount === null || commitment.value_amount === undefined || commitment.value_amount === ""
    ? null : finiteNonNegative(commitment.value_amount, "value_amount");
  const currency = value === null ? null : String(commitment.value_currency || "").trim().toUpperCase() || null;
  return {
    commitment_id: commitment.id || null,
    review_priority_score: score,
    score_components: {
      overdue_days: overdueDays, overdue_points: overdueScore,
      priority_points: priorityScore, contradiction_points: contradictionScore,
      missing_owner_points: missingOwnerScore, missing_deadline_points: missingDeadlineScore
    },
    exposure: value === null || !currency ? null : { amount: value, currency, classification: "recorded_commitment_value_not_realised_loss" },
    evidence: { supporting_count: supporting, contradicting_count: contradictions, sufficient_for_review: supporting > 0 },
    recommendation: contradictions ? "resolve_conflicting_evidence" :
      overdueDays > 0 ? "review_overdue_commitment" :
      !commitment.owner ? "assign_accountable_owner" :
      !deadline && open ? "establish_deadline" : "review_commitment",
    requires_human_review: contradictions > 0 || overdueDays > 0 || !commitment.owner
  };
}

/**
 * Measures observed change. Both observations must be explicitly verified and sourced.
 * Positive values represent benefit; negative values represent deterioration.
 * This function never treats commitment value or a forecast as realised benefit.
 */
export function measureVerifiedImpact(input = {}) {
  const kind = String(input.metric_kind || "");
  if (!["revenue", "cost", "hours"].includes(kind)) throw new Error("metric_kind must be revenue, cost, or hours.");
  if (input.baseline_verified !== true || input.observed_verified !== true)
    return { status: "unverified", realised_benefit: null, reason: "Both baseline and observed outcome require verification." };
  if (!String(input.baseline_source_ref || "").trim() || !String(input.observed_source_ref || "").trim())
    throw new Error("Verified measurements require source references for both observations.");
  const baseline = finiteNonNegative(input.baseline_value, "baseline_value");
  const observed = finiteNonNegative(input.observed_value, "observed_value");
  let unit = kind === "hours" ? "hours" : String(input.currency || "").trim().toUpperCase();
  if (kind !== "hours" && !unit) throw new Error("A currency is required for revenue and cost measurements.");
  const delta = kind === "cost" ? baseline - observed : observed - baseline;
  return {
    status: "verified_observation",
    metric_kind: kind,
    baseline: { value: baseline, unit, source_ref: String(input.baseline_source_ref).trim() },
    observed: { value: observed, unit, source_ref: String(input.observed_source_ref).trim() },
    realised_benefit: { value: delta, unit, positive: delta > 0 },
    interpretation: delta > 0 ? "improvement_observed" : delta < 0 ? "deterioration_observed" : "no_change_observed",
    attribution: "Observed change; causation by NODUS has not been established."
  };
}

export const IMPACT_ENGINE_EXPORTS = { assessCommitmentImpact, measureVerifiedImpact };
