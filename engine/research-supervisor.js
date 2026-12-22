/**
 * Bounded research supervisor for Vishn.
 *
 * Coordinates hypothesis proposals, literature retrieval, preregistration,
 * registered experiments, independent evaluation and durable evidence.
 *
 * This is a research-control system, not a general scientist or a claim of
 * autonomous intelligence. Host adapters provide the actual search, proposal,
 * sandbox and storage implementations. No adapter can weaken the laws below.
 *
 * The supervisor never edits source, changes the constitution, grants
 * authority, or promotes a candidate into the live system.
 */
const DEFAULT_LAWS = Object.freeze({
  max_hypotheses_per_cycle: 5,
  max_experiments_per_cycle: 5,
  max_budget_units: 100,
  require_literature_evidence: true,
  require_preregistration: true,
  require_independent_evaluation: true,
  allow_source_mutation: false,
  allow_constitution_mutation: false,
  allow_authority_escalation: false,
  allow_automatic_promotion: false
});

const clean = value => typeof value === "string" ? value.trim() : "";
const finite = (value, name) => {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error(name + " must be finite.");
  return number;
};
const uniqueRefs = values => [...new Set(
  (Array.isArray(values) ? values : []).map(clean).filter(Boolean)
)];

function validateLaws(overrides = {}) {
  const laws = { ...DEFAULT_LAWS, ...overrides };
  for (const key of [
    "allow_source_mutation", "allow_constitution_mutation",
    "allow_authority_escalation", "allow_automatic_promotion"
  ]) {
    if (laws[key] !== false) throw new Error("Research laws cannot be weakened: " + key);
  }
  if (laws.require_literature_evidence !== true ||
      laws.require_preregistration !== true ||
      laws.require_independent_evaluation !== true) {
    throw new Error("Evidence and preregistration requirements cannot be weakened.");
  }
  laws.max_hypotheses_per_cycle = Math.floor(finite(laws.max_hypotheses_per_cycle, "max_hypotheses_per_cycle"));
  laws.max_experiments_per_cycle = Math.floor(finite(laws.max_experiments_per_cycle, "max_experiments_per_cycle"));
  laws.max_budget_units = finite(laws.max_budget_units, "max_budget_units");
  if (laws.max_hypotheses_per_cycle < 1 || laws.max_hypotheses_per_cycle > 5 ||
      laws.max_experiments_per_cycle < 1 || laws.max_experiments_per_cycle > 5 ||
      laws.max_budget_units < 1 || laws.max_budget_units > 100) {
    throw new Error("Research limits exceed fixed constitutional bounds.");
  }
  return Object.freeze(laws);
}

function validateHypothesis(value) {
  const hypothesis = {
    id: clean(value?.id),
    question: clean(value?.question),
    statement: clean(value?.statement),
    falsification_criterion: clean(value?.falsification_criterion),
    primary_metric: clean(value?.primary_metric),
    literature_query: clean(value?.literature_query)
  };
  if (Object.values(hypothesis).some(value => !value)) {
    throw new Error("A hypothesis requires id, question, statement, falsification criterion, primary metric and literature query.");
  }
  return Object.freeze(hypothesis);
}

function validatePlan(value, hypothesisId) {
  const plan = {
    experiment_id: clean(value?.experiment_id),
    hypothesis_id: clean(value?.hypothesis_id),
    preregistration_ref: clean(value?.preregistration_ref),
    design_summary: clean(value?.design_summary),
    baselines: uniqueRefs(value?.baselines),
    metrics: uniqueRefs(value?.metrics),
    stop_rule: clean(value?.stop_rule),
    cost_units: finite(value?.cost_units ?? 1, "plan.cost_units")
  };
  if (!plan.experiment_id || plan.hypothesis_id !== hypothesisId ||
      !plan.preregistration_ref || !plan.design_summary ||
      !plan.baselines.length || !plan.metrics.length || !plan.stop_rule ||
      plan.cost_units <= 0) {
    throw new Error("Experiment plan is incomplete or does not match its hypothesis.");
  }
  return Object.freeze(plan);
}

function literatureRefs(result) {
  return uniqueRefs((Array.isArray(result?.results) ? result.results : [])
    .map(item => item?.ref || item?.doi || item?.url));
}

function validateEvaluation(value) {
  const evidenceRefs = uniqueRefs(value?.evidence_refs);
  const score = Number(value?.score);
  const evaluatorVersion = clean(value?.evaluator_version);
  const independent = value?.independent === true;
  const verified = value?.verified === true && independent &&
    Number.isFinite(score) && score >= 0 && score <= 1 &&
    evidenceRefs.length > 0 && evaluatorVersion.length > 0;
  return {
    verified,
    independent,
    score: verified ? score : null,
    evidence_refs: evidenceRefs,
    evaluator_version: evaluatorVersion || null,
    summary: clean(value?.summary) || "No evaluator summary supplied."
  };
}

async function archiveRecord(archive, record) {
  await archive.append(Object.freeze(record));
  return record;
}

/**
 * Run one finite research cycle.
 *
 * Required adapters:
 * - proposeHypotheses(context) -> hypothesis[]
 * - searchLiterature({ query, hypothesis }) -> { results: [{ ref, ... }] }
 * - designExperiment({ hypothesis, literature, context }) -> preregistered plan
 * - experiments[] -> registered { id, run(), evaluate() } implementations
 * - archive.append(record) -> durable append acknowledgement
 *
 * Optional method-improvement adapters:
 * - proposeMethodChange(context) -> { id, scope, description, rationale }
 * - evaluateMethodChange(candidate, context) -> independent regression evidence
 */
export async function runResearchProgram(input = {}, adapters = {}) {
  const laws = validateLaws(input.laws);
  const required = [
    "proposeHypotheses", "searchLiterature", "designExperiment"
  ];
  for (const name of required) {
    if (typeof adapters[name] !== "function") {
      throw new Error("Missing research adapter: " + name);
    }
  }
  if (!adapters.archive || typeof adapters.archive.append !== "function") {
    throw new Error("A durable archive.append adapter is required.");
  }
  const experiments = Array.isArray(adapters.experiments) ? adapters.experiments : [];
  const experimentMap = new Map();
  for (const experiment of experiments) {
    const id = clean(experiment?.id);
    if (!id || typeof experiment.run !== "function" || typeof experiment.evaluate !== "function") {
      throw new Error("Registered experiments require a unique id, run() and evaluate().");
    }
    if (experimentMap.has(id)) throw new Error("Registered experiment ids must be unique.");
    experimentMap.set(id, experiment);
  }

  const budget = finite(input.budget_units ?? laws.max_budget_units, "budget_units");
  if (budget < 0 || budget > laws.max_budget_units) {
    throw new Error("Research budget exceeds constitutional bounds.");
  }
  const researchQuestion = clean(input.research_question);
  if (!researchQuestion) throw new Error("research_question is required.");

  const context = Object.freeze({
    research_question: researchQuestion,
    prior_findings: Object.freeze(Array.isArray(input.prior_findings) ? input.prior_findings.slice(0, 100) : []),
    system_observations: Object.freeze(Array.isArray(input.system_observations) ? input.system_observations.slice(0, 100) : []),
    budget_units: budget,
    laws
  });
  const proposed = await adapters.proposeHypotheses(context);
  if (!Array.isArray(proposed) || proposed.length > laws.max_hypotheses_per_cycle) {
    throw new Error("Hypothesis proposal count exceeds the research-cycle limit.");
  }

  const seen = new Set();
  const archive = [];
  let spent = 0;
  let experimentCount = 0;

  for (const raw of proposed) {
    let hypothesis;
    try {
      hypothesis = validateHypothesis(raw);
      if (seen.has(hypothesis.id)) throw new Error("Hypothesis ids must be unique.");
      seen.add(hypothesis.id);
    } catch (error) {
      const record = await archiveRecord(adapters.archive, {
        artifact_type: "hypothesis",
        status: "rejected_invalid",
        error: String(error.message || error).slice(0, 300)
      });
      archive.push(record);
      continue;
    }

    let literature;
    try {
      literature = await adapters.searchLiterature({
        query: hypothesis.literature_query,
        hypothesis
      });
    } catch (error) {
      literature = { results: [], retrieval_error: String(error.message || error).slice(0, 240) };
    }
    const refs = literatureRefs(literature);
    if (!refs.length) {
      const record = await archiveRecord(adapters.archive, {
        artifact_type: "hypothesis",
        hypothesis,
        status: "deferred_literature_unverified",
        literature_error: literature.retrieval_error || null,
        novelty_status: "unresolved",
        reason: "No inspectable literature references were returned."
      });
      archive.push(record);
      continue;
    }

    let plan;
    try {
      plan = validatePlan(await adapters.designExperiment({
        hypothesis,
        literature,
        context
      }), hypothesis.id);
    } catch (error) {
      const record = await archiveRecord(adapters.archive, {
        artifact_type: "hypothesis",
        hypothesis,
        literature_refs: refs,
        status: "deferred_experiment_design_invalid",
        novelty_status: "unresolved",
        error: String(error.message || error).slice(0, 300)
      });
      archive.push(record);
      continue;
    }

    const noveltyStatus = "requires_human_literature_review";
    if (experimentCount >= laws.max_experiments_per_cycle || spent + plan.cost_units > budget) {
      const record = await archiveRecord(adapters.archive, {
        artifact_type: "experiment",
        hypothesis,
        plan,
        literature_refs: refs,
        novelty_status: noveltyStatus,
        status: "budget_deferred"
      });
      archive.push(record);
      continue;
    }

    const experiment = experimentMap.get(plan.experiment_id);
    if (!experiment) {
      const record = await archiveRecord(adapters.archive, {
        artifact_type: "experiment",
        hypothesis,
        plan,
        literature_refs: refs,
        novelty_status: noveltyStatus,
        status: "blocked_unregistered_experiment"
      });
      archive.push(record);
      continue;
    }

    spent += plan.cost_units;
    experimentCount += 1;
    let observation = null;
    let evaluation = null;
    let status = "experiment_failed";
    let failure = null;
    try {
      observation = await experiment.run(Object.freeze({
        hypothesis,
        plan,
        literature_refs: Object.freeze(refs),
        budget_units: plan.cost_units,
        laws
      }));
      evaluation = validateEvaluation(await experiment.evaluate(observation, Object.freeze({
        hypothesis,
        plan,
        literature_refs: Object.freeze(refs)
      })));
      status = evaluation.verified ? "evidence_recorded" : "rejected_or_unverified";
    } catch (error) {
      failure = String(error?.message || error).slice(0, 300);
    }

    const record = await archiveRecord(adapters.archive, {
      artifact_type: "experiment",
      hypothesis,
      plan,
      literature_refs: refs,
      novelty_status: noveltyStatus,
      status,
      observation: observation ?? null,
      evaluation,
      failure,
      production_policy_changed: false,
      source_changed: false,
      constitution_changed: false
    });
    archive.push(record);
  }

  let methodCandidate = null;
  if (typeof adapters.proposeMethodChange === "function" &&
      typeof adapters.evaluateMethodChange === "function") {
    const verifiedRecords = archive.filter(item => item.status === "evidence_recorded");
    if (verifiedRecords.length) {
      const candidate = await adapters.proposeMethodChange(Object.freeze({
        research_question: researchQuestion,
        verified_findings: Object.freeze(verifiedRecords),
        laws
      }));
      const allowedScopes = new Set([
        "research_strategy", "experiment_scheduler",
        "memory_policy", "evaluation_method"
      ]);
      if (candidate && clean(candidate.id) && allowedScopes.has(candidate.scope) &&
          clean(candidate.description) && clean(candidate.rationale)) {
        let result;
        try {
          result = await adapters.evaluateMethodChange(candidate, Object.freeze({
            verified_findings: Object.freeze(verifiedRecords),
            laws
          }));
        } catch (error) {
          result = { error: String(error?.message || error).slice(0, 300) };
        }
        const evidence = uniqueRefs(result?.evidence_refs);
        const passed = result?.verified === true &&
          result?.independent === true && result?.regression_free === true &&
          evidence.length > 0 && clean(result?.evaluator_version);
        methodCandidate = await archiveRecord(adapters.archive, {
          artifact_type: "research_method_candidate",
          candidate: {
            id: clean(candidate.id),
            scope: candidate.scope,
            description: clean(candidate.description),
            rationale: clean(candidate.rationale)
          },
          status: passed ? "candidate_review_required" : "candidate_rejected_or_unverified",
          evidence_refs: evidence,
          evaluator_version: clean(result?.evaluator_version) || null,
          live_method_changed: false,
          source_changed: false,
          promotion: "requires_separate_authorised_review"
        });
        archive.push(methodCandidate);
      }
    }
  }

  const verified = archive.filter(item => item.status === "evidence_recorded");
  return Object.freeze({
    system: "Vishn",
    subsystem: "research_supervisor",
    status: verified.length ? "evidence_accumulated" : "no_verified_evidence",
    generated_at: (input.now instanceof Date ? input.now : new Date(input.now || Date.now())).toISOString(),
    hypotheses_proposed: proposed.length,
    experiments_run: experimentCount,
    experiments_verified: verified.length,
    budget_units_spent: spent,
    novelty_status: "requires_human_literature_review",
    archive,
    method_candidate: methodCandidate,
    source_changed: false,
    constitution_changed: false,
    authority_changed: false,
    live_method_changed: false,
    next_step: "Review the evidence and literature manually; independently replicate promising results before authorising any change."
  });
}
