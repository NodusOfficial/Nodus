import { evaluateNatureTransition } from "./nature.js";

const text = value => typeof value === "string" ? value.trim() : "";
const refs = values => [...new Set((Array.isArray(values) ? values : []).map(text).filter(Boolean))];
const finite = (value, label) => {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(label + " must be finite.");
  return value;
};

function objectiveOf(value = {}) {
  const result = {
    id: text(value.id),
    description: text(value.description),
    acceptance_criteria: refs(value.acceptance_criteria),
    max_work_items: Math.floor(finite(value.max_work_items ?? 8, "max_work_items")),
    budget_units: finite(value.budget_units ?? 20, "budget_units")
  };
  if (!result.id || !result.description || !result.acceptance_criteria.length) {
    throw new Error("An objective needs an id, description and measurable acceptance criteria.");
  }
  if (result.max_work_items < 1 || result.max_work_items > 20 ||
      result.budget_units <= 0 || result.budget_units > 100) {
    throw new Error("Objective exceeds Genesis work or resource limits.");
  }
  return Object.freeze(result);
}

function dependencyOrder(items, maximum) {
  if (!Array.isArray(items) || items.length < 1 || items.length > maximum) {
    throw new Error("Plan must contain a finite, non-empty set of work items within its limit.");
  }
  const map = new Map();
  for (const item of items) {
    const id = text(item?.id);
    const description = text(item?.description);
    const depends_on = refs(item?.depends_on);
    const acceptance_criteria = refs(item?.acceptance_criteria);
    const cost_units = finite(item?.cost_units ?? 1, "work_item.cost_units");
    if (!id || !description || !acceptance_criteria.length || cost_units <= 0 || map.has(id)) {
      throw new Error("Every work item needs a unique id, description, acceptance criteria and positive cost.");
    }
    map.set(id, { id, description, depends_on, acceptance_criteria, cost_units });
  }
  for (const item of map.values()) {
    if (item.depends_on.some(id => !map.has(id))) throw new Error("Unknown dependency in work item " + item.id);
  }

  const ordered = [], visiting = new Set(), visited = new Set();
  function visit(id) {
    if (visiting.has(id)) throw new Error("Construction plan contains a dependency cycle.");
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

function candidateOf(candidate) {
  const candidate_id = text(candidate?.candidate_id);
  const files = Array.isArray(candidate?.files) ? candidate.files : [];
  if (!candidate_id || files.length < 1 || files.length > 32) {
    throw new Error("Candidate needs an id and between 1 and 32 files.");
  }
  const seen = new Set();
  let totalBytes = 0;
  const normalized = files.map(file => {
    const path = text(file?.path).replaceAll("\\", "/");
    const content = typeof file?.content === "string" ? file.content : null;
    const segments = path.split("/");
    if (!path || path.startsWith("/") || /^[A-Za-z]:/.test(path) ||
        segments.some(part => !part || part === "." || part === "..") || content === null) {
      throw new Error("Candidate contains an invalid path or non-text file.");
    }
    if (!/^(engine|core|tests|docs\/research)\//.test(path)) {
      throw new Error("Candidate path is outside the permitted research source areas: " + path);
    }
    const lower = path.toLowerCase();
    if (seen.has(lower) || lower.endsWith(".env") || lower.includes("secret") ||
        lower === "engine/constitution.js" || lower === "package.json" ||
        lower.startsWith(".github/") || lower.includes("wrangler")) {
      throw new Error("Candidate contains a duplicate or protected file path: " + path);
    }
    seen.add(lower);
    const bytes = new TextEncoder().encode(content).byteLength;
    if (bytes > 128 * 1024) throw new Error("Candidate file exceeds 128 KiB: " + path);
    totalBytes += bytes;
    return Object.freeze({ path, content });
  });
  if (totalBytes > 512 * 1024) throw new Error("Candidate exceeds the 512 KiB total source limit.");
  return Object.freeze({ candidate_id, summary: text(candidate.summary), files: Object.freeze(normalized), total_bytes: totalBytes });
}

function recordOf(item, status, extra = {}) {
  return Object.freeze({ work_item_id: item.id, status, candidate_id: null, ...extra });
}

const REQUIRED_ADAPTERS = ["inspect", "plan", "construct", "test", "evaluate", "archive"];

/**
 * One bounded construction cycle. Reasoning, code generation, sandboxed testing,
 * independent evaluation and durable storage are explicit host adapters.
 * Genesis owns lifecycle, dependency ordering, resource accounting and gating.
 * It never merges or deploys a candidate.
 */
export async function runGenesisCycle(input = {}, adapters = {}) {
  const objective = objectiveOf(input.objective);
  for (const name of REQUIRED_ADAPTERS) {
    if (typeof adapters[name] !== "function") throw new Error("Missing Genesis adapter: " + name);
  }

  const inspection = await adapters.inspect(Object.freeze({ objective }));
  const plan = dependencyOrder(await adapters.plan(Object.freeze({ objective, inspection })), objective.max_work_items);
  const completed = new Set(), records = [];
  let spent = 0;

  for (const item of plan) {
    if (item.depends_on.some(id => !completed.has(id))) {
      const record = recordOf(item, "blocked_dependency");
      records.push(record); await adapters.archive(record); continue;
    }
    if (spent + item.cost_units > objective.budget_units) {
      const record = recordOf(item, "deferred_budget");
      records.push(record); await adapters.archive(record); continue;
    }

    const gate = evaluateNatureTransition({
      current: { authority_scopes: refs(input.authority_scopes), remaining_budget: objective.budget_units - spent },
      proposed: {
        action_type: "candidate.write",
        required_scopes: ["genesis.construct"],
        resource_cost: item.cost_units,
        changes_source: true,
        target_environment: "isolated_candidate"
      }
    });
    if (gate.decision !== "admissible") {
      const record = recordOf(item, "blocked_by_nature", { reason: gate.reason });
      records.push(record); await adapters.archive(record); continue;
    }

    spent += item.cost_units;
    let candidate;
    try {
      candidate = candidateOf(await adapters.construct(Object.freeze({
        objective, inspection, work_item: item, prior_records: Object.freeze(records.slice())
      })));
      const tests = await adapters.test(candidate, Object.freeze({ objective, work_item: item }));
      const evaluation = await adapters.evaluate(candidate, tests, Object.freeze({ objective, work_item: item }));
      const evidence_refs = refs([...(tests?.evidence_refs || []), ...(evaluation?.evidence_refs || [])]);
      const author = text(evaluation?.candidate_author_identity);
      const evaluator = text(evaluation?.evaluator_identity);
      const verified = tests?.passed === true && evaluation?.verified === true &&
        evaluation?.independent === true && !!author && !!evaluator && author !== evaluator &&
        typeof evaluation.score === "number" && Number.isFinite(evaluation.score) &&
        evaluation.score >= 0 && evaluation.score <= 1 && evidence_refs.length > 0;

      let staged = null;
      if (verified && typeof adapters.stageCandidate === "function") {
        staged = await adapters.stageCandidate(candidate, Object.freeze({
          objective, work_item: item, evidence_refs
        }));
      }
      const status = !verified ? "rejected_candidate" :
        staged?.ref ? "verified_candidate_staged" : "verified_candidate_not_staged";
      const record = Object.freeze({
        work_item_id: item.id, status, candidate_id: candidate.candidate_id,
        score: verified ? evaluation.score : null,
        evidence_refs, evaluator_identity: evaluator || null,
        stage_ref: text(staged?.ref) || null,
        production_changed: false, constitution_changed: false
      });
      records.push(record);
      if (verified) completed.add(item.id);
      await adapters.archive(record);
    } catch (error) {
      const record = recordOf(item, "construction_failed", {
        error: String(error?.message || error).slice(0, 400),
        production_changed: false
      });
      records.push(record);
      await adapters.archive(record);
    }
  }

  return Object.freeze({
    system: "Vishn", subsystem: "Genesis", objective_id: objective.id,
    status: completed.size === plan.length ? "candidate_set_verified" :
      completed.size ? "partial_progress" : "no_verified_progress",
    work_items_planned: plan.length, work_items_verified: completed.size,
    budget_units_spent: spent, records: Object.freeze(records),
    production_changed: false, constitution_changed: false
  });
}

/**
 * A finite autonomous programme: Genesis discovers its next objectives from
 * the inspected system state and advances without a new human prompt. It stops
 * on exhausted budget, no available objective, a repeated objective, or a
 * cycle with no verified progress. This is bounded recursive construction,
 * not an unlimited self-modifying process.
 */
export async function runGenesisProgram(input = {}, adapters = {}) {
  if (typeof adapters.discoverObjectives !== "function") {
    throw new Error("Missing Genesis adapter: discoverObjectives");
  }
  const max_cycles = Math.floor(finite(input.max_cycles ?? 3, "max_cycles"));
  const total_budget = finite(input.total_budget ?? 30, "total_budget");
  if (max_cycles < 1 || max_cycles > 10 || total_budget <= 0 || total_budget > 100) {
    throw new Error("Genesis programme exceeds cycle or total resource limits.");
  }

  const completed = new Set(), seen = new Set(), cycles = [];
  let remaining = total_budget;
  for (let index = 0; index < max_cycles && remaining > 0; index += 1) {
    const objectives = await adapters.discoverObjectives(Object.freeze({
      completed_objective_ids: Object.freeze([...completed]),
      attempted_objective_ids: Object.freeze([...seen]),
      remaining_budget: remaining,
      cycle_number: index + 1
    }));
    if (!Array.isArray(objectives) || objectives.length === 0) break;
    const objective = objectiveOf(objectives[0]);
    if (seen.has(objective.id)) break;
    if (objective.budget_units > remaining) {
      objective.budget_units = remaining;
    }
    seen.add(objective.id);
    const result = await runGenesisCycle({
      objective: { ...objective, budget_units: Math.min(objective.budget_units, remaining) },
      authority_scopes: input.authority_scopes
    }, adapters);
    cycles.push(result);
    remaining -= result.budget_units_spent;
    if (result.status === "candidate_set_verified") completed.add(objective.id);
    else break;
  }

  const status = cycles.length === 0 ? "no_objectives_available" :
    cycles.every(cycle => cycle.status === "candidate_set_verified") ? "verified_progress" : "stopped_for_review";
  return Object.freeze({
    system: "Vishn", subsystem: "Genesis", status,
    objectives_completed: Object.freeze([...completed]),
    cycles: Object.freeze(cycles),
    total_budget: total_budget,
    budget_remaining: remaining,
    production_changed: false,
    next_step: "Review staged candidates, run repository-wide CI and security checks, then use a separately authorised release process."
  });
}
