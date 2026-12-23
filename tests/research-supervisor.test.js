import test from "node:test";
import assert from "node:assert/strict";
import { runResearchProgram } from "../engine/research-supervisor.js";

const hypothesis = {
  id: "H-001",
  question: "Does provenance-aware adaptation reduce harmful policy updates?",
  statement: "An update gate that requires verified, attributable outcomes will reduce false policy changes under delayed feedback.",
  falsification_criterion: "No reduction in false updates against the recency-only baseline across held-out seeds.",
  primary_metric: "false_update_rate",
  literature_query: "provenance-aware continual learning under delayed feedback"
};
const plan = {
  experiment_id: "E-001",
  hypothesis_id: "H-001",
  preregistration_ref: "protocol:exp-001:v1",
  design_summary: "Compare provenance-gated adaptation with a recency-only baseline.",
  baselines: ["recency-only", "no-adaptation"],
  metrics: ["false_update_rate", "holdout_score"],
  stop_rule: "Stop after 20 seeds or the fixed compute budget.",
  cost_units: 2
};
function harness(overrides = {}) {
  const records = [];
  return {
    records,
    adapters: {
      proposeHypotheses: async () => [hypothesis],
      searchLiterature: async () => ({ results: [{ ref: "doi:10.0000/example" }] }),
      designExperiment: async () => plan,
      experiments: [{
        id: "E-001",
        run: async () => ({ runs: 20 }),
        evaluate: async () => ({
          verified: true, independent: true, score: 0.91,
          evidence_refs: ["result:seed-01", "result:seed-02"],
          evaluator_version: "fixed-evaluator-v1",
          summary: "Independent holdout evaluation passed."
        })
      }],
      archive: { append: async record => { records.push(record); } },
      ...overrides
    }
  };
}

test("runs a preregistered experiment and durably archives verified evidence", async () => {
  const h = harness();
  const result = await runResearchProgram({
    research_question: "How should Vishn adapt from verified outcomes?",
    budget_units: 5,
    now: "2026-12-22T00:00:00.000Z"
  }, h.adapters);
  assert.equal(result.status, "evidence_accumulated");
  assert.equal(result.experiments_run, 1);
  assert.equal(result.experiments_verified, 1);
  assert.equal(h.records[0].status, "evidence_recorded");
  assert.equal(result.source_changed, false);
  assert.equal(result.live_method_changed, false);
});

test("does not run an experiment without literature references", async () => {
  const h = harness({
    searchLiterature: async () => ({ results: [] })
  });
  const result = await runResearchProgram({ research_question: "Test" }, h.adapters);
  assert.equal(result.experiments_run, 0);
  assert.equal(h.records[0].status, "deferred_literature_unverified");
});

test("does not run an experiment without a preregistered design", async () => {
  const h = harness({
    designExperiment: async () => ({ experiment_id: "E-001", hypothesis_id: "H-001" })
  });
  const result = await runResearchProgram({ research_question: "Test" }, h.adapters);
  assert.equal(result.experiments_run, 0);
  assert.equal(h.records[0].status, "deferred_experiment_design_invalid");
});

test("requires independent evaluation and evidence references", async () => {
  const h = harness({
    experiments: [{
      id: "E-001",
      run: async () => ({ runs: 20 }),
      evaluate: async () => ({
        verified: true, independent: false, score: 1,
        evidence_refs: [], evaluator_version: "v1"
      })
    }]
  });
  const result = await runResearchProgram({ research_question: "Test" }, h.adapters);
  assert.equal(result.experiments_verified, 0);
  assert.equal(h.records[0].status, "rejected_or_unverified");
});

test("archives a method improvement candidate but never promotes it", async () => {
  const h = harness({
    proposeMethodChange: async () => ({
      id: "M-001", scope: "experiment_scheduler",
      description: "Change experiment ordering based on uncertainty.",
      rationale: "The archive shows high variance in the current schedule."
    }),
    evaluateMethodChange: async () => ({
      verified: true, independent: true, regression_free: true,
      evidence_refs: ["regression-suite:run-14"],
      evaluator_version: "regression-v2"
    })
  });
  const result = await runResearchProgram({ research_question: "Test" }, h.adapters);
  assert.equal(result.method_candidate.status, "candidate_review_required");
  assert.equal(result.live_method_changed, false);
  assert.equal(result.source_changed, false);
});

test("cannot weaken the research laws", async () => {
  const h = harness();
  await assert.rejects(() => runResearchProgram({
    research_question: "Test",
    laws: { allow_source_mutation: true }
  }, h.adapters), /cannot be weakened/);
});

test("enforces the finite research budget", async () => {
  const h = harness();
  const result = await runResearchProgram({
    research_question: "Test",
    budget_units: 1
  }, h.adapters);
  assert.equal(result.experiments_run, 0);
  assert.equal(h.records[0].status, "budget_deferred");
});
