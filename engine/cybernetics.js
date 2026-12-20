/**
 * Bounded discrete feedback control for operational metrics.
 *
 * This module proposes internal adjustments only. It does not execute business
 * actions, infer causality, or learn a control policy from unverified outcomes.
 */
function finiteNumber(value, name) {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error(name + " must be a finite number");
  return number;
}

function clamp(value, lower, upper) {
  return Math.min(upper, Math.max(lower, value));
}

/**
 * Compare an observed metric with a target and propose a bounded correction.
 * gain is proportional controller gain in [0, 1].
 */
export function proposeControlAdjustment({
  target,
  observed,
  gain = 0.35,
  maxStep,
  deadband = 0
} = {}) {
  const desired = finiteNumber(target, "target");
  const actual = finiteNumber(observed, "observed");
  const k = finiteNumber(gain, "gain");
  const limit = finiteNumber(maxStep, "maxStep");
  const band = finiteNumber(deadband, "deadband");
  if (k < 0 || k > 1) throw new Error("gain must be between 0 and 1");
  if (limit <= 0) throw new Error("maxStep must be greater than zero");
  if (band < 0) throw new Error("deadband cannot be negative");

  const error = desired - actual;
  const withinDeadband = Math.abs(error) <= band;
  const rawAdjustment = withinDeadband ? 0 : error * k;
  const adjustment = clamp(rawAdjustment, -limit, limit);

  return Object.freeze({
    target: desired,
    observed: actual,
    error,
    gain: k,
    deadband: band,
    raw_adjustment: rawAdjustment,
    adjustment,
    proposed_value: actual + adjustment,
    within_deadband: withinDeadband,
    saturated: adjustment !== rawAdjustment,
    execution: "proposal_only"
  });
}

/**
 * Evaluate whether a later observation is closer to the target than baseline.
 * Improvement is descriptive; this function does not claim causal attribution.
 */
export function evaluateControlOutcome({
  target,
  baseline,
  observed,
  tolerance = 0
} = {}) {
  const desired = finiteNumber(target, "target");
  const before = finiteNumber(baseline, "baseline");
  const after = finiteNumber(observed, "observed");
  const band = finiteNumber(tolerance, "tolerance");
  if (band < 0) throw new Error("tolerance cannot be negative");

  const baselineError = Math.abs(desired - before);
  const observedError = Math.abs(desired - after);
  const errorReduction = baselineError - observedError;

  return Object.freeze({
    target: desired,
    baseline: before,
    observed: after,
    baseline_error: baselineError,
    observed_error: observedError,
    error_reduction: errorReduction,
    within_tolerance: observedError <= band,
    improved: errorReduction > 0,
    regressed: errorReduction < 0,
    causal_attribution: "not_established"
  });
}
