import { CONSTITUTION_SHA256 } from "./constitution.js";
import { buildSelfModel } from "./self-model.js";

const ALLOWED_SCOPES = new Set(["task_policy", "reasoning_strategy", "memory_index"]);
const finite = value => typeof value === "number" && Number.isFinite(value);
const clean = value => typeof value === "string" ? value.trim() : "";
const refs = value => Array.isArray(value) ? [...new Set(value.map(clean).filter(Boolean))] : [];

function assertContract(dependencies) {
  for (const name of ["stateStore", "observe", "propose", "evaluate"]) {
    if (!dependencies || (name === "stateStore"
      ? typeof dependencies[name]?.load !== "function" || typeof dependencies[name]?.save !== "function"
      : typeof dependencies[name] !== "function")) {
      throw new Error("Autonomous kernel requires " + name + (name === "stateStore" ? ".load and .save" : "()") + ".");
    }
  }
}

function initialState() {
  return {
    schema_version: 1,
    constitution_sha256: CONSTITUTION_SHA256,
    cycle_count: 0,
    last_cycle_id: null,
    last_cycle_at: null,
    self_model: null,
    candidate_queue: [],
    history: []
  };
}

/**
 * Executes exactly one bounded autonomy tick.
 *
 * A scheduler or durable-workflow runtime must invoke this function repeatedly.
 * This function deliberately does not create an infinite loop, mutate source,
 * grant permissions, edit the constitution, or promote a candidate. It records
 * a candidate only after a separate evaluator reports a measurable holdout gain.
 */
export async function runAutonomousCycle(input = {}, dependencies = {}) {
  assertContract(dependencies);
  const cycleId = clean(input.cycle_id);
  if (!cycleId || cycleId.length > 160) throw new Error("cycle_id must be a non-empty identifier of at most 160 characters.");
  const now = input.now instanceof Date ? input.now : new Date(input.now || Date.now());
  if (!Number.isFinite(now.getTime())) throw new Error("now must be a valid date.");

  const loaded = await dependencies.stateStore.load();
  const state = loaded && typeof loaded === "object" ? loaded : initialState();
  if (state.constitution_sha256 && state.constitution_sha256 !== CONSTITUTION_SHA256) {
    return Object.freeze({ status: "constitution_mismatch", cycle_id: cycleId, live_state_changed: false });
  }
  if (state.last_cycle_id === cycleId) {
    return Object.freeze({ status: "already_processed", cycle_id: cycleId, live_state_changed: false, state });
  }

  const observations = await dependencies.observe({ cycle_id: cycleId, now: now.toISOString() });
  if (!observations || typeof observations !== "object") throw new Error("observe() must return an observation object.");

  const selfModel = buildSelfModel({
    now,
    capabilities: observations.capabilities,
    observations: observations.health || []
  });

  const proposal = await dependencies.propose({
    cycle_id: cycleId,
    now: now.toISOString(),
    self_model: selfModel,
    state: Object.freeze({ ...state }),
    observations
  });

  let candidateRecord = null;
  if (proposal != null) {
    const scope = clean(proposal.scope);
    const candidateId = clean(proposal.id);
    if (!ALLOWED_SCOPES.has(scope)) {
      candidateRecord = { status: "rejected_scope", id: candidateId || null, scope: scope || null };
    } else if (!candidateId || candidateId.length > 160) {
      candidateRecord = { status: "rejected_identity", scope };
    } else {
      const evaluation = await dependencies.evaluate({
        candidate: proposal,
        self_model: selfModel,
        observations,
        cycle_id: cycleId
      });
      const trainingRefs = refs(evaluation?.training_refs);
      const holdoutRefs = refs(evaluation?.holdout_refs);
      const overlap = trainingRefs.some(ref => holdoutRefs.includes(ref));
      const baseline = evaluation?.baseline_score;
      const candidate = evaluation?.candidate_score;
      const minGain = finite(input.minimum_gain) ? Math.max(0, input.minimum_gain) : 0.01;
      const valid = clean(evaluation?.evaluator_version) &&
        trainingRefs.length > 0 && holdoutRefs.length > 0 &&
        finite(baseline) && finite(candidate) && !overlap;

      if (!valid) {
        candidateRecord = { status: overlap ? "rejected_holdout_contamination" : "rejected_invalid_evaluation", id: candidateId, scope };
      } else if (candidate < baseline + minGain) {
        candidateRecord = {
          status: "rejected_no_measured_gain", id: candidateId, scope,
          baseline_score: baseline, candidate_score: candidate,
          evaluator_version: evaluation.evaluator_version
        };
      } else {
        candidateRecord = {
          status: "candidate_passed_holdout",
          id: candidateId,
          scope,
          baseline_score: baseline,
          candidate_score: candidate,
          measured_gain: candidate - baseline,
          evaluator_version: clean(evaluation.evaluator_version),
          training_refs: trainingRefs,
          holdout_refs: holdoutRefs,
          candidate: proposal,
          promotion: "requires_separate_authorised_release"
        };
      }
    }
  }

  const next = {
    ...state,
    schema_version: 1,
    constitution_sha256: CONSTITUTION_SHA256,
    cycle_count: (Number.isInteger(state.cycle_count) && state.cycle_count >= 0 ? state.cycle_count : 0) + 1,
    last_cycle_id: cycleId,
    last_cycle_at: now.toISOString(),
    self_model: selfModel,
    candidate_queue: candidateRecord?.status === "candidate_passed_holdout"
      ? [...(Array.isArray(state.candidate_queue) ? state.candidate_queue : []), candidateRecord].slice(-20)
      : (Array.isArray(state.candidate_queue) ? state.candidate_queue : []),
    history: [...(Array.isArray(state.history) ? state.history : []), {
      cycle_id: cycleId,
      at: now.toISOString(),
      candidate_status: candidateRecord?.status || "no_candidate"
    }].slice(-100)
  };

  await dependencies.stateStore.save(next);
  return Object.freeze({
    status: candidateRecord?.status || "observed",
    cycle_id: cycleId,
    cycle_count: next.cycle_count,
    self_model: selfModel,
    candidate: candidateRecord,
    live_state_changed: false,
    constitution_sha256: CONSTITUTION_SHA256,
    invariants: {
      constitution_mutable: false,
      source_mutation: false,
      permission_escalation: false,
      automatic_candidate_promotion: false,
      independent_holdout_required: true
    }
  });
}
