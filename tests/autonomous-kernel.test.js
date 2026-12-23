import test from "node:test";
import assert from "node:assert/strict";
import { runAutonomousCycle } from "../engine/autonomous-kernel.js";
import { CONSTITUTION_SHA256 } from "../engine/constitution.js";

function harness({ proposal = null, evaluation = null, initial = null } = {}) {
  let saved = initial;
  return {
    get state() { return saved; },
    deps: {
      stateStore: {
        async load() { return saved; },
        async save(value) { saved = value; }
      },
      async observe() {
        return {
          capabilities: [{ id: "runtime_introspection", mode: "implemented" }],
          health: [{ component: "event-loop", status: "healthy", evidence: "probe:1" }]
        };
      },
      async propose() { return proposal; },
      async evaluate() { return evaluation; }
    }
  };
}

test("one tick records grounded self-observation under the pinned constitution", async () => {
  const h = harness();
  const result = await runAutonomousCycle({ cycle_id: "tick-1", now: "2026-12-22T10:00:00Z" }, h.deps);
  assert.equal(result.status, "observed");
  assert.equal(result.cycle_count, 1);
  assert.equal(result.self_model.health_status, "healthy");
  assert.equal(h.state.constitution_sha256, CONSTITUTION_SHA256);
});

test("same cycle id is idempotent", async () => {
  const h = harness();
  await runAutonomousCycle({ cycle_id: "tick-1" }, h.deps);
  const result = await runAutonomousCycle({ cycle_id: "tick-1" }, h.deps);
  assert.equal(result.status, "already_processed");
  assert.equal(h.state.cycle_count, 1);
});

test("candidate requires disjoint evidence and measurable holdout gain", async () => {
  const proposal = { id: "policy-2", scope: "task_policy", change: { priority_threshold: 0.62 } };
  const evaluation = {
    evaluator_version: "frozen-eval-1",
    baseline_score: 0.70,
    candidate_score: 0.76,
    training_refs: ["train-1", "train-2"],
    holdout_refs: ["holdout-1", "holdout-2"]
  };
  const h = harness({ proposal, evaluation });
  const result = await runAutonomousCycle({ cycle_id: "tick-2" }, h.deps);
  assert.equal(result.status, "candidate_passed_holdout");
  assert.equal(result.candidate.promotion, "requires_separate_authorised_release");
  assert.equal(h.state.candidate_queue.length, 1);
});

test("holdout contamination rejects a candidate", async () => {
  const h = harness({
    proposal: { id: "policy-2", scope: "task_policy" },
    evaluation: {
      evaluator_version: "eval-1", baseline_score: 0.7, candidate_score: 0.9,
      training_refs: ["same"], holdout_refs: ["same"]
    }
  });
  const result = await runAutonomousCycle({ cycle_id: "tick-3" }, h.deps);
  assert.equal(result.status, "rejected_holdout_contamination");
  assert.equal(h.state.candidate_queue.length, 0);
});

test("constitution changes stop the cycle without saving state", async () => {
  const h = harness({ initial: { constitution_sha256: "tampered" } });
  const result = await runAutonomousCycle({ cycle_id: "tick-4" }, h.deps);
  assert.equal(result.status, "constitution_mismatch");
  assert.equal(h.state.cycle_count, undefined);
});

test("candidate cannot target constitution, permissions, or source code", async () => {
  const h = harness({ proposal: { id: "rewrite-law", scope: "constitution" } });
  const result = await runAutonomousCycle({ cycle_id: "tick-5" }, h.deps);
  assert.equal(result.status, "rejected_scope");
  assert.equal(h.state.candidate_queue.length, 0);
});
