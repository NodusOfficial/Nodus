/**
 * Norbert operational control kernel.
 *
 * Converts measured business-state deviations into bounded, ranked proposals.
 * It does not execute external actions or claim causal impact.
 */

const finite = (value, name) => {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(name + " must be finite");
  return n;
};
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

function validateMetric(metric, index) {
  if (!metric || typeof metric !== "object") throw new Error("metrics[" + index + "] must be an object");
  const id = typeof metric.id === "string" ? metric.id.trim() : "";
  if (!id) throw new Error("metrics[" + index + "].id is required");
  const direction = metric.direction ?? "at_least";
  if (!["at_least", "at_most"].includes(direction)) throw new Error("direction must be at_least or at_most");
  const target = finite(metric.target, "target");
  const observed = finite(metric.observed, "observed");
  const tolerance = finite(metric.tolerance ?? 0, "tolerance");
  const impact = finite(metric.impact ?? 1, "impact");
  const confidence = finite(metric.confidence ?? 1, "confidence");
  const effort = finite(metric.effort ?? 1, "effort");
  const gain = finite(metric.gain ?? 0.35, "gain");
  const maxStep = finite(metric.max_step ?? Math.max(Math.abs(target), 1), "max_step");
  if (tolerance < 0 || impact < 0 || effort <= 0 || confidence < 0 || confidence > 1) {
    throw new Error("tolerance and impact must be non-negative; effort positive; confidence in [0,1]");
  }
  if (gain < 0 || gain > 1 || maxStep <= 0) throw new Error("gain must be in [0,1] and max_step positive");
  return { id, direction, target, observed, tolerance, impact, confidence, effort, gain, maxStep,
    unit: typeof metric.unit === "string" ? metric.unit.slice(0, 24) : "" };
}

/**
 * Evaluate a set of business control signals.
 * Error is signed in the direction of the desired correction.
 * Priority is an explainable expected-attention score, not a probability.
 */
export function evaluateOperationalControls({ metrics = [], max_proposals = 20 } = {}) {
  if (!Array.isArray(metrics)) throw new Error("metrics must be an array");
  if (metrics.length > 500) throw new Error("metrics exceeds the 500-signal limit");
  const limit = Number(max_proposals);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error("max_proposals must be an integer from 1 to 100");

  const proposals = metrics.map((raw, index) => {
    const m = validateMetric(raw, index);
    const signedError = m.direction === "at_least" ? m.target - m.observed : m.observed - m.target;
    const deviation = Math.max(0, signedError - m.tolerance);
    const scale = Math.max(Math.abs(m.target), Math.abs(m.observed), 1);
    const normalizedDeviation = deviation / scale;
    const rawCorrection = deviation * m.gain;
    const correction = clamp(rawCorrection, 0, m.maxStep);
    const priorityScore = 100 * m.impact * m.confidence * normalizedDeviation / m.effort;
    return Object.freeze({
      metric_id: m.id,
      direction: m.direction,
      target: m.target,
      observed: m.observed,
      signed_error: signedError,
      tolerance: m.tolerance,
      normalized_deviation: normalizedDeviation,
      control_error: deviation,
      proposed_correction: correction,
      proposed_target_state: m.direction === "at_least" ? m.observed + correction : m.observed - correction,
      saturated: correction !== rawCorrection,
      priority_score: Number(priorityScore.toFixed(4)),
      status: deviation === 0 ? "within_tolerance" : "requires_attention",
      confidence: m.confidence,
      impact_weight: m.impact,
      effort_weight: m.effort,
      unit: m.unit,
      execution: "proposal_only",
      requires_human_approval: deviation > 0
    });
  }).sort((a, b) => b.priority_score - a.priority_score || a.metric_id.localeCompare(b.metric_id));

  return Object.freeze({
    status: "evaluated",
    signals_received: metrics.length,
    signals_with_deviation: proposals.filter(p => p.status === "requires_attention").length,
    proposals: proposals.slice(0, limit),
    omitted_proposals: Math.max(0, proposals.length - limit),
    control_policy: "tolerance_gate_then_bounded_proportional_correction",
    ranking_policy: "impact_times_confidence_times_normalized_deviation_divided_by_effort",
    execution_boundary: Object.freeze({ external_actions: false, records_mutated: false, human_approval_required: true })
  });
}
