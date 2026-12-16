const POSITIVE = new Set(["won", "renewed", "expanded"]);
const NEGATIVE = new Set(["lost", "no_decision", "contracted"]);
const MIN_VERIFIED_SAMPLE = 5;

function cleanSource(value) {
  const source = typeof value === "string" ? value.trim().toLowerCase().replace(/\\s+/g, " ") : "";
  return source ? source.slice(0, 80) : "unknown";
}

function wilsonInterval(successes, total, z = 1.96) {
  if (!total) return { lower: 0, upper: 1 };
  const p = successes / total;
  const z2 = z * z;
  const denominator = 1 + z2 / total;
  const center = (p + z2 / (2 * total)) / denominator;
  const margin = z * Math.sqrt((p * (1 - p) / total) + (z2 / (4 * total * total))) / denominator;
  return {
    lower: Math.max(0, Number((center - margin).toFixed(4))),
    upper: Math.min(1, Number((center + margin).toFixed(4)))
  };
}

function summarize(items) {
  const positive = items.filter(item => POSITIVE.has(item.outcome_type)).length;
  const negative = items.filter(item => NEGATIVE.has(item.outcome_type)).length;
  const total = positive + negative;
  return {
    verified_outcomes: total,
    positive_outcomes: positive,
    negative_outcomes: negative,
    // Beta(1,1) prior: conservative smoothing prevents tiny samples from
    // producing extreme rates. This is descriptive, not causal attribution.
    posterior_mean: Number(((positive + 1) / (total + 2)).toFixed(4)),
    interval_95: wilsonInterval(positive, total)
  };
}

/**
 * Derive durable, tenant-local learning from independently source-verified outcomes.
 * Operator-entered and disputed outcomes are counted as feedback volume but never
 * influence the learned rates. The result is advisory context, not an execution policy.
 */
export function buildExperienceLearning({ leads = [], outcomes = [], now = new Date() } = {}) {
  if (!Array.isArray(leads) || !Array.isArray(outcomes)) {
    throw new Error("leads and outcomes must be arrays");
  }
  const timestamp = now instanceof Date ? now : new Date(now);
  if (!Number.isFinite(timestamp.getTime())) throw new Error("A valid learning timestamp is required");

  const sourceByLead = new Map(leads.map(lead => [String(lead.id), cleanSource(lead.source)]));
  const verified = [];
  let operatorRecorded = 0;
  let disputed = 0;
  for (const outcome of outcomes) {
    if (outcome?.verification_status === "disputed") {
      disputed++;
      continue;
    }
    if (outcome?.verification_status !== "source_verified") {
      if (outcome?.verification_status === "operator_recorded" || !outcome?.verification_status) operatorRecorded++;
      continue;
    }
    if (!POSITIVE.has(outcome.outcome_type) && !NEGATIVE.has(outcome.outcome_type)) continue;
    verified.push({ outcome_type: outcome.outcome_type, source: cleanSource(outcome.source || sourceByLead.get(String(outcome.lead_id))) });
  }

  const overall = summarize(verified);
  const cohorts = new Map();
  for (const item of verified) {
    if (!cohorts.has(item.source)) cohorts.set(item.source, []);
    cohorts.get(item.source).push(item);
  }

  const sourcePatterns = [];
  for (const [source, items] of cohorts) {
    const summary = summarize(items);
    const sufficientlyObserved = summary.verified_outcomes >= MIN_VERIFIED_SAMPLE;
    let direction = "insufficient_evidence";
    if (sufficientlyObserved && overall.verified_outcomes >= MIN_VERIFIED_SAMPLE && source !== "unknown") {
      const a = summary.interval_95;
      const b = overall.interval_95;
      if (a.lower > b.upper) direction = "higher_observed_success_rate";
      else if (a.upper < b.lower) direction = "lower_observed_success_rate";
      else direction = "no_clear_difference";
    }
    sourcePatterns.push({
      source,
      ...summary,
      evidence_status: sufficientlyObserved ? "sample_threshold_met" : "insufficient_sample",
      comparison_to_workspace: direction
    });
  }
  sourcePatterns.sort((a, b) => b.verified_outcomes - a.verified_outcomes || a.source.localeCompare(b.source));

  return {
    version: "1.0.0",
    generated_at: timestamp.toISOString(),
    learning_basis: "tenant_local_source_verified_outcomes_only",
    overall,
    source_patterns: sourcePatterns,
    feedback_quality: {
      source_verified_outcomes: verified.length,
      operator_recorded_excluded: operatorRecorded,
      disputed_excluded: disputed,
      minimum_cohort_sample: MIN_VERIFIED_SAMPLE
    },
    learned_insights: sourcePatterns
      .filter(item => ["higher_observed_success_rate", "lower_observed_success_rate"].includes(item.comparison_to_workspace))
      .map(item => ({
        type: item.comparison_to_workspace,
        source: item.source,
        observed_rate: item.posterior_mean,
        verified_sample: item.verified_outcomes,
        confidence_interval_95: item.interval_95,
        statement: item.comparison_to_workspace === "higher_observed_success_rate"
          ? "This source has a higher observed positive-outcome rate than the workspace baseline."
          : "This source has a lower observed positive-outcome rate than the workspace baseline.",
        limitation: "Association only. This does not establish causation or justify automatic budget, pricing, or outreach changes."
      })),
    guardrails: {
      tenant_isolation: "workspace_scoped",
      unverified_feedback_changes_learning: false,
      automatic_strategy_mutation: false,
      external_actions: false,
      model_output_is_authoritative: false
    }
  };
}
