/**
 * Constitutional self-research kernel.
 *
 * Runs only registered, bounded experiments. It can discover evidence about
 * candidate hypotheses and retain results; it cannot rewrite source, alter its
 * constitution, grant authority, or promote a candidate into production.
 * This is an experiment controller, not consciousness or autonomous discovery
 * of arbitrary scientific truths.
 */
const DEFAULT_LAWS = Object.freeze({
  max_experiments_per_cycle: 8,
  max_budget_units: 100,
  require_evidence: true,
  allow_source_mutation: false,
  allow_constitution_mutation: false,
  allow_authority_escalation: false,
  allow_unbounded_execution: false
});

const clean = value => typeof value === "string" ? value.trim() : "";
const finite = (value, name) => {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error(name + " must be finite.");
  return number;
};

function validateLaws(input = {}) {
  const laws = { ...DEFAULT_LAWS, ...input };
  if (laws.allow_source_mutation !== false ||
      laws.allow_constitution_mutation !== false ||
      laws.allow_authority_escalation !== false ||
      laws.allow_unbounded_execution !== false ||
      laws.require_evidence !== true) {
    throw new Error("Non-negotiable constitutional research laws cannot be weakened.");
  }
  laws.max_experiments_per_cycle = Math.floor(finite(laws.max_experiments_per_cycle, "max_experiments_per_cycle"));
  laws.max_budget_units = finite(laws.max_budget_units, "max_budget_units");
  if (laws.max_experiments_per_cycle < 1 || laws.max_experiments_per_cycle > 8 ||
      laws.max_budget_units < 1 || laws.max_budget_units > 100) {
    throw new Error("Research limits exceed constitutional bounds.");
  }
  return Object.freeze(laws);
}

/**
 * Execute one finite research cycle. Each experiment must be registered by the
 * host and expose run() plus evaluate(). The host remains responsible for
 * sandboxing experiment code and persisting the returned archive.
 */
export async function runConstitutionalResearchCycle(input = {}, runtime = {}) {
  const laws = validateLaws(input.laws);
  const experiments = Array.isArray(runtime.experiments) ? runtime.experiments : [];
  if (experiments.length > laws.max_experiments_per_cycle) {
    throw new Error("Experiment count exceeds the constitutional cycle limit.");
  }
  const budget = finite(input.budget_units ?? laws.max_budget_units, "budget_units");
  if (budget < 0 || budget > laws.max_budget_units) throw new Error("Research budget exceeds constitutional bounds.");

  const ids = new Set();
  const archive = [];
  let spent = 0;
  for (const experiment of experiments) {
    const id = clean(experiment?.id);
    const hypothesis = clean(experiment?.hypothesis);
    const cost = finite(experiment?.cost_units ?? 1, "experiment.cost_units");
    if (!id || !hypothesis || typeof experiment.run !== "function" ||
        typeof experiment.evaluate !== "function") {
      throw new Error("Each registered experiment requires id, hypothesis, run(), and evaluate().");
    }
    if (ids.has(id)) throw new Error("Experiment ids must be unique.");
    ids.add(id);
    if (cost <= 0) throw new Error("Experiment cost must be positive.");
    if (spent + cost > budget) {
      archive.push({ experiment_id: id, hypothesis, status: "budget_deferred", cost_units: cost });
      continue;
    }
    spent += cost;
    try {
      const observation = await experiment.run(Object.freeze({
        budget_units: cost,
        laws,
        prior_results: Object.freeze(archive.slice())
      }));
      const evaluation = await experiment.evaluate(observation);
      const evidenceRefs = Array.isArray(evaluation?.evidence_refs)
        ? [...new Set(evaluation.evidence_refs.map(clean).filter(Boolean))] : [];
      const verified = evaluation?.verified === true &&
        Number.isFinite(Number(evaluation.score)) &&
        Number(evaluation.score) >= 0 && Number(evaluation.score) <= 1 &&
        evidenceRefs.length > 0;
      archive.push({
        experiment_id: id,
        hypothesis,
        status: verified ? "evidence_recorded" : "rejected_or_unverified",
        score: verified ? Number(evaluation.score) : null,
        evidence_refs: evidenceRefs,
        observation: observation ?? null,
        evaluator: clean(evaluation?.evaluator) || "registered_experiment_evaluator"
      });
    } catch (error) {
      archive.push({
        experiment_id: id,
        hypothesis,
        status: "experiment_failed",
        error: String(error?.message || error).slice(0, 300)
      });
    }
  }

  const verified = archive.filter(item => item.status === "evidence_recorded");
  return Object.freeze({
    system: "Vishn",
    subsystem: "constitutional_self_research",
    status: verified.length ? "evidence_accumulated" : "no_verified_evidence",
    generated_at: (input.now instanceof Date ? input.now : new Date(input.now || Date.now())).toISOString(),
    experiments_registered: experiments.length,
    experiments_verified: verified.length,
    budget_units_spent: spent,
    laws,
    archive,
    production_policy_changed: false,
    source_changed: false,
    constitution_changed: false,
    next_step: "A separately governed review may use verified evidence to propose a new experiment or policy candidate."
  });
}
