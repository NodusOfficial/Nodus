/**
 * Conservative policy adaptation.
 *
 * Produces a candidate policy from verified, attributable outcomes, then evaluates
 * it on a separate holdout set. It never mutates the live policy. Promotion is an
 * explicit external governance decision.
 */
const finite = (value, name) => {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error(name + " must be finite.");
  return number;
};
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function validatePolicy(policy) {
  if (!policy || typeof policy !== "object") throw new Error("current_policy is required.");
  const threshold = finite(policy.priority_threshold, "priority_threshold");
  if (threshold < 0 || threshold > 1) throw new Error("priority_threshold must be in [0,1].");
  return { ...policy, priority_threshold: threshold, version: String(policy.version || "1") };
}

function verifiedRows(rows) {
  if (!Array.isArray(rows)) throw new Error("outcome_history must be an array.");
  return rows.filter(row =>
    row && row.verified === true &&
    row.attribution === "direct" &&
    typeof row.success === "boolean" &&
    Number.isFinite(Number(row.priority_score)) &&
    Number(row.priority_score) >= 0 && Number(row.priority_score) <= 1 &&
    typeof row.evidence_ref === "string" && row.evidence_ref.trim().length > 0
  );
}

function utility(rows, threshold) {
  if (!rows.length) return null;
  let correct = 0;
  for (const row of rows) {
    const selected = Number(row.priority_score) >= threshold;
    if (selected === row.success) correct += 1;
  }
  return correct / rows.length;
}

/**
 * Candidate threshold moves toward the midpoint of successful and unsuccessful
 * verified score distributions. A holdout set must improve by the configured
 * margin; otherwise the proposal is rejected. This is a simple baseline policy,
 * not a claim of optimal learning.
 */
export function proposeSafeAdaptation(input = {}) {
  const policy = validatePolicy(input.current_policy);
  const training = verifiedRows(input.outcome_history);
  const holdout = verifiedRows(input.holdout_history);
  const minSamples = Math.max(4, Math.floor(finite(input.min_samples ?? 20, "min_samples")));
  const maxStep = clamp(finite(input.max_step ?? 0.05, "max_step"), 0, 0.2);
  const requiredGain = clamp(finite(input.required_holdout_gain ?? 0.02, "required_holdout_gain"), 0, 1);

  const baseline = utility(holdout, policy.priority_threshold);
  const base = {
    status: "insufficient_evidence",
    live_policy_changed: false,
    current_policy: policy,
    candidate_policy: null,
    training_samples: training.length,
    holdout_samples: holdout.length,
    baseline_holdout_utility: baseline,
    candidate_holdout_utility: null,
    limitations: [
      "Only directly attributable, independently verified outcomes are eligible.",
      "This threshold learner is a simple heuristic, not a causal model.",
      "A passing holdout does not establish safety under distribution shift.",
      "The live policy is never mutated by this function."
    ]
  };
  if (training.length < minSamples || holdout.length < minSamples) return Object.freeze(base);

  const successes = training.filter(row => row.success).map(row => Number(row.priority_score)).sort((a,b) => a-b);
  const failures = training.filter(row => !row.success).map(row => Number(row.priority_score)).sort((a,b) => a-b);
  if (!successes.length || !failures.length) return Object.freeze({ ...base, status: "no_class_separation" });

  const median = values => values[Math.floor((values.length - 1) / 2)];
  const proposed = clamp((median(successes) + median(failures)) / 2, 0, 1);
  const threshold = clamp(proposed, policy.priority_threshold - maxStep, policy.priority_threshold + maxStep);
  const candidate = { ...policy, version: policy.version + "+candidate", priority_threshold: Number(threshold.toFixed(6)) };
  const candidateUtility = utility(holdout, threshold);
  const gain = candidateUtility - baseline;
  const accepted = gain >= requiredGain;

  return Object.freeze({
    ...base,
    status: accepted ? "candidate_passed_holdout" : "candidate_rejected",
    candidate_policy: candidate,
    candidate_holdout_utility: candidateUtility,
    holdout_gain: gain,
    live_policy_changed: false,
    promotion: "requires_separate_authorised_review"
  });
}
