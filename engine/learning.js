// Bounded, tenant-scoped adaptation from explicit operator feedback.
// Feedback changes review ordering only. It never changes evidence, confidence,
// business facts, lifecycle state, or permission decisions.
const POSITIVE = new Set(["accepted"]);
const NEGATIVE = new Set(["rejected"]);
const DAY = 86400000;

export function deriveLearningProfile(feedback = [], {
  tenantId,
  now = new Date(),
  minimumEffectiveSamples = 5,
  halfLifeDays = 90,
  maxAdjustment = 8
} = {}) {
  const at = now instanceof Date ? now : new Date(now);
  if (!Number.isFinite(at.getTime())) throw new Error("A valid learning timestamp is required.");
  if (!Array.isArray(feedback)) throw new Error("feedback must be an array.");
  if (!tenantId || typeof tenantId !== "string") throw new Error("A tenantId is required to prevent cross-tenant learning.");
  if (!Number.isFinite(minimumEffectiveSamples) || minimumEffectiveSamples < 1) throw new Error("minimumEffectiveSamples must be positive.");
  if (!Number.isFinite(halfLifeDays) || halfLifeDays <= 0) throw new Error("halfLifeDays must be positive.");

  const groups = new Map();
  for (const item of feedback) {
    if (!item || item.tenant_id !== tenantId) continue;
    const type = String(item.recommendation_type || "").trim();
    const status = String(item.feedback_status || "").toLowerCase();
    // Completion is a positive outcome only when independently verified.
    const positive = POSITIVE.has(status) || (status === "completed" && item.outcome_verified === true);
    const negative = NEGATIVE.has(status);
    if (!type || (!positive && !negative)) continue;
    const created = Date.parse(item.created_at || "");
    if (!Number.isFinite(created) || created > at.getTime()) continue;
    const ageDays = Math.max(0, (at.getTime() - created) / DAY);
    const weight = Math.pow(0.5, ageDays / halfLifeDays);
    const bucket = groups.get(type) || { positive: 0, negative: 0, effective_samples: 0 };
    if (positive) bucket.positive += weight;
    else bucket.negative += weight;
    bucket.effective_samples += weight;
    groups.set(type, bucket);
  }

  const profile = {};
  for (const [type, bucket] of groups) {
    // Beta(2,2) prior prevents small samples from producing extreme changes.
    const posteriorMean = (2 + bucket.positive) / (4 + bucket.effective_samples);
    const eligible = bucket.effective_samples >= minimumEffectiveSamples;
    const rawAdjustment = (posteriorMean - 0.5) * 2 * maxAdjustment;
    profile[type] = {
      eligible,
      effective_samples: Number(bucket.effective_samples.toFixed(3)),
      posterior_acceptance_rate: Number(posteriorMean.toFixed(4)),
      review_preference_adjustment: eligible ? Math.max(-maxAdjustment, Math.min(maxAdjustment, Math.round(rawAdjustment))) : 0,
      method: "recency-weighted Beta(2,2); operator feedback only",
      half_life_days: halfLifeDays
    };
  }
  return { tenant_id: tenantId, generated_at: at.toISOString(), profile };
}

export function getReviewPreferenceAdjustment(profile, recommendationType) {
  const entry = profile?.profile?.[recommendationType];
  return entry?.eligible === true && Number.isFinite(entry.review_preference_adjustment)
    ? entry.review_preference_adjustment : 0;
}
