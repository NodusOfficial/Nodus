import { evaluateNatureTransition } from "./nature.js";

const clean = value => typeof value === "string" ? value.trim() : "";
const finite = (value, name) => {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(name + " must be a finite number.");
  return value;
};
const refs = values => [...new Set((Array.isArray(values) ? values : []).map(clean).filter(Boolean))];

function validateObjective(value = {}) {
  const objective = {
    id: clean(value.id),
    description: clean(value.description),
    acceptance_criteria: refs(value.acceptance_criteria),
    max_work_items: Math.floor(finite(value.max_work_items ?? 8, "max_work_items")),
    budget_units: finite(value.budget_units ?? 20, "budget_units")
  };
  if (!objective.id || !objective.description || !objective.acceptance_criteria.length) {
    throw new Error("Genesis requires an objective id, description and measurable acceptance criteria.");
  }
  if (objective.max_work_items < 1 || objective.max_work_items > 20 ||
      objective.budget_units <= 0 || objective.budget_units > 100) {
    throw new Error("Genesis objective exceeds fixed work or resource bounds.");
  }
  return Object.freeze(objective);
}

function orderWork(items, maximum) {
  if (!Array.isArray(items) || items.length === 0 || items.length > maximum) {
    throw new Error("The construction plan must contain a finite, non-empty set of work items within the objective limit.");
  }
  const map = new Map();
  for (const item of items) {
    const id = clean(item?.id);
    const description = clean(item?.description);
    const dependencies = refs(item?.depends_on);
    const acceptance = refs(item?.acceptance_criteria);
    const cost = finite(item?.cost_units ?? 1, "work_item.cost_units");
    if (!id || !description || !acceptance.length || cost <= 0 || map.has(id)) {
      throw new Error("Each work item needs a unique id, description, acceptance criteria and positive cost.");
    }
    map.set(id, { id, description, depends_on: dependencies, acceptance_criteria: acceptance, cost_units: cost });
  }
  for (const item of map.values()) {
    if (item.depends_on.some(id => !map.has(id))) throw new Error("A work item references an unknown dependency: " + item.id);
  }
  const ordered = [];
  const visiting = new Set();
  const visited = new Set();
  function visit(id) {
    if (visiting.has(id)) throw new Error("The construction plan contains a dependency cycle.");
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dependency of map.get(id).depends_on) visit(dependency);
    visiting.delete(id);
    visited.add(id);
    ordered.push(map.get(id));
  }
  for (const id of map.keys()) visit(id);
  return ordered;
}

function validateCandidate(candidate) {
  const candidateId = clean(candidate?.candidate_id);
  const files = Array.isArray(candidate?.files) ? candidate.files : [];
  if (!candidateId || !files.length) throw new Error("Construction must return a candidate id and at least one source file.");
  const normalized = files.map(file => {
    const path = clean(file?.path).replaceAll("\\", "/");
    const content = typeof file?.content === "string" ? file.content : null;
    const parts = path.split("/");
    if (!path || path.startsWith("/") || /^[A-Za-z]:/.test(path) ||
        parts.some(part => part === ".." || part === "." || part === "") ||
        content === null) {
      throw new Error("Candidate contains an invalid source path or non-text file.");
    }
    const lower = path.toLowerCase();
    if (lower === "ved.md" || lower === "engine/constitution.js" ||
        lower.includes("secret") || lower.endsWith(".env")) {
      throw new Error("Candidate attempted to modify protected constitutional or secret material.");
    }
    return Object.freeze({ path, content });
  });
  return Object.freeze({ candidate_id: candidateId, summary: clean(candidate.summary), files: Object.freeze(normalized) });
}

/**
 * Run one bounded recursive construction cycle.
 *
 * Adapters supply the actual planning/reasoning, code construction, isolated
 * tests, independent evaluation and durable archive. Genesis owns the lifecycle,
 * dependency ordering, resource accounting and invariant gate. A staged
 * candidate is never merged or deployed by this function.
 */
export async function runGenesisCycle(input = {}, adapters = {}) {
  const objective = validateObjective(input.objective);
  const required = ["inspect", "plan", "construct", "test", "evaluate", "archive"];
  for (const name of required) {
    if (typeof adapters[name] !== "function") throw new Error("Missing Genesis adapter: " + name);
  }

  const inspection = await adapters.inspect(Object.freeze({ objective }));
  const plan = orderWork(await adapters.plan(Object.freeze({ objective, inspection })), objective.max_work_items);
  const authority = {
    authority_scopes: refs(input.authority_scopes),
    remaining_budget: objective.budget_units
  };
  const completed = new Set();
  const records = [];
  let spent = 0;

  for (const item of plan) {
    if (item.depends_on.some(id => !completed.has(id))) {
      const record = { work_item_id: item.id, status: "blocked_dependency", candidate_id: null };
      records.push(record);
      await adapters.archive(Object.freeze(record));
      continue;
    }
    if (spent + item.cost_units > objective.budget_units) {
      const record = { work_item_id: item.id, status: "deferred_budget", candidate_id: null };
      records.push(record);
      await adapters.archive(Object.freeze(record));
      continue;
    }

    const gate = evaluateNatureTransition({
      current: { ...authority, remaining_budget: objective.budget_units - spent },
      proposed: {
        action_type: "candidate.write",
        required_scopes: ["genesis.construct"],
        resource_cost: item.cost_units,
        changes_source: true,
        target_environment: "isolated_candidate"
      }
    });
    if (gate.decision !== "admissible") {
      const record = { work_item_id: item.id, status: "blocked_by_nature", reason: gate.reason, candidate_id: null };
      records.push(record);
      await adapters.archive(Object.freeze(record));
      continue;
    }

    spent += item.cost_units;
    try {
      const candidate = validateCandidate(await adapters.construct(Object.freeze({
        objective, inspection, work_item: item, prior_records: Object.freeze(records.slice())
      })));
      const testResult = await adapters.test(candidate, Object.freeze({ objective, work_item: item }));
      const evaluation = await adapters.evaluate(candidate, testResult, Object.freeze({ objective, work_item: item }));
      const evidence = refs([...(testResult?.evidence_refs || []), ...(evaluation?.evidence_refs || [])]);
      const evaluatorIdentity = clean(evaluation?.evaluator_identity);
      const authorIdentity = clean(evaluation?.candidate_author_identity);
      const independent = evaluation?.independent === true &&
        evaluatorIdentity !== "" && authorIdentity !== "" && evaluatorIdentity !== authorIdentity;
      const verified = testResult?.passed === true &&
        evaluation?.verified === true && independent &&
        typeof evaluation.score === "number" && Number.isFinite(evaluation.score) &&
        evaluation.score >= 0 && evaluation.score <= 1 && evidence.length > 0;

      let staged = null;
      if (verified && typeof adapters.stageCandidate === "function") {
        staged = await adapters.stageCandidate(candidate, Object.freeze({
          objective, work_item: item, evidence_refs: evidence
        }));
      }
      const record = Object.freeze({
        work_item_id: item.id,
        status: verified ? (staged ? "verified_candidate_staged" : "verified_candidate") : "rejected_candidate",
        candidate_id: candidate.candidate_id,
        score: verified ? evaluation.score : null,
        evidence_refs: evidence,
        evaluator_identity: clean(evaluation?.evaluator_identity) || null,
        stage_ref: clean(staged?.ref) || null,
        production_changed: false,
        constitution_changed: false
      });
      records.push(record);
      if (verified) completed.add(item.id);
      await adapters.archive(record);
    } catch (error) {
      const record = Object.freeze({
        work_item_id: item.id,
        status: "construction_failed",
        candidate_id: null,
        error: String(error?.message || error).slice(0, 400),
        production_changed: false
      });
      records.push(record);
      await adapters.archive(record);
    }
  }

  return Object.freeze({
    system: "Vishn",
    subsystem: "Genesis",
    objective_id: objective.id,
    status: completed.size === plan.length ? "candidate_set_verified" : completed.size ? "partial_progress" : "no_verified_progress",
    work_items_planned: plan.length,
    work_items_verified: completed.size,
    budget_units_spent: spent,
    records: Object.freeze(records),
    production_changed: false,
    constitution_changed: false,
    next_step: "Review verified candidate artifacts, run repository-wide CI and security checks, then require an authorised release."
  });
}
