import test from "node:test";
import assert from "node:assert/strict";
import { runPipeline } from "../engine/pipeline.js";
import {
  betaPosterior, updateHypotheses, shannonEntropy, analyzeCausalImpact, optimizePortfolio,
  buildQubo, quboEnergy, solveQuboAnnealing, runQuantumBackend, buildIntelligenceAssessment
} from "../engine/intelligence.js";

test("Bayesian outcome learning ignores unverified and malformed outcomes", () => {
  const posterior = betaPosterior([
    { verified: true, success: true },
    { verified: true, success: false },
    { verified: false, success: false },
    { verified: true, success: true, weight: 0.5 }
  ]);
  assert.equal(posterior.verified_successes, 1.5);
  assert.equal(posterior.verified_failures, 1);
  assert.equal(posterior.effective_sample_size, 2.5);
  assert.equal(posterior.status, "insufficient_verified_history");
});

test("hypothesis probabilities normalize after likelihood updates", () => {
  const result = updateHypotheses(
    [{ id: "approval", prior: 0.5 }, { id: "lost", prior: 0.5 }],
    [{ likelihoods: { approval: 0.8, lost: 0.2 } }]
  );
  assert.ok(Math.abs(result.reduce((sum, item) => sum + item.probability, 0) - 1) < 1e-12);
  assert.ok(result[0].probability > result[1].probability);
});

test("causal propagation uses only explicitly causal edges and prevents cycles", () => {
  const result = analyzeCausalImpact({
    nodes: [{ id: "payment" }, { id: "cash" }, { id: "supplier" }],
    edges: [
      { from: "payment", to: "cash", type: "causes", strength: 0.8 },
      { from: "cash", to: "supplier", type: "causes", strength: 0.5 },
      { from: "payment", to: "supplier", type: "correlates", strength: 1 },
      { from: "supplier", to: "payment", type: "causes", strength: 1 }
    ]
  }, ["payment"]);
  assert.equal(result.impacts.find(x => x.node_id === "cash").propagation_probability, 0.8);
  assert.equal(result.impacts.find(x => x.node_id === "supplier").propagation_probability, 0.4);
  assert.equal(result.correlation_edges_ignored, 1);
});

test("portfolio optimizer respects action count, budget and conflicts", () => {
  const result = optimizePortfolio([
    { id: "a", expected_value: 10, confidence: 1, resource_cost: 4 },
    { id: "b", expected_value: 8, confidence: 1, resource_cost: 3 },
    { id: "c", expected_value: 7, confidence: 1, resource_cost: 2, conflicts: ["b"] }
  ], { max_actions: 2, resource_budget: 6 });
  assert.deepEqual(result.selected_ids.sort(), ["a", "c"]);
  assert.equal(result.resource_cost, 6);
  assert.equal(result.optimality, "exact_for_supplied_model");
});

test("QUBO energy penalizes selecting conflicting actions", () => {
  const qubo = buildQubo([
    { id: "a", expected_value: 4, confidence: 1 },
    { id: "b", expected_value: 3, confidence: 1 }
  ], { max_actions: 1 });
  assert.ok(quboEnergy(qubo, ["a"]) < quboEnergy(qubo, ["a", "b"]));
  const solved = solveQuboAnnealing(qubo, { seed: 7, iterations: 2000 });
  assert.deepEqual(solved.selected_ids, ["a"]);
  assert.equal(solved.quantum_hardware_used, false);
});

test("quantum backend refuses to imply hardware execution when no adapter exists", async () => {
  const result = await runQuantumBackend({ variables: [], linear: {}, quadratic: [], offset: 0 }, null);
  assert.equal(result.status, "not_configured");
  assert.equal(result.quantum_hardware_used, false);
});

test("quantum backend validates returned variables and records declared execution class", async () => {
  const qubo = buildQubo([{ id: "a", expected_value: 1, confidence: 1 }]);
  const result = await runQuantumBackend(qubo, {
    solveQubo: async () => ({ provider: "test-provider", backend: "test-qpu", job_id: "job-1", execution_backend: "quantum_hardware", receipt_verified: true, selected_ids: ["a"] })
  });
  assert.equal(result.quantum_hardware_used, true);
  assert.equal(result.structurally_verified, true);
  const invalid = await runQuantumBackend(qubo, { solveQubo: async () => ({ selected_ids: ["not-a-variable"] }) });
  assert.equal(invalid.status, "rejected");
});

test("decision assessment learns only from verified history and returns optimization diagnostics", async () => {
  const options = [{ id: "followup", confidence: 0.8, action: { type: "followup.schedule" }, lead_id: "lead-1", expected_value: 100 }];
  const assessment = await buildIntelligenceAssessment(options, {
    outcome_history: Array.from({ length: 6 }, (_, index) => ({ action_type: "followup.schedule", verified: true, success: index < 5 }))
  });
  assert.equal(assessment.ranked_options[0].probability_basis, "historically_informed");
  assert.ok(assessment.ranked_options[0].success_probability > 0.5);
  assert.equal(assessment.portfolio.selected_ids[0], "followup");
  assert.equal(assessment.optimization_benchmark.quantum_hardware_used, false);
});

test("12-stage pipeline returns intelligence diagnostics and preserves approval boundaries", async () => {
  const result = await runPipeline({ question: "Review current business", data: {} });
  assert.equal(result.status, "approval_required");
  assert.ok(result.intelligence);
  assert.equal(result.intelligence.optimization_benchmark.quantum_hardware_used, false);
  assert.ok(result.trace.find(item => item.step === "compare").output.portfolio);
});

test("exact portfolio search resolves dependencies even when the dependent sorts first", () => {
  const result = optimizePortfolio([
    { id: "child", expected_value: 10, confidence: 1, depends_on: ["parent"] },
    { id: "parent", expected_value: 1, confidence: 1 }
  ], { max_actions: 2 });
  assert.deepEqual(result.selected_ids, ["child", "parent"]);
});
 
test("quantum provider failures do not interrupt classical intelligence", async () => {
  const result = await buildIntelligenceAssessment(
    [{ id: "candidate", confidence: 0.9, action: { type: "task.create" } }],
    {},
    { quantumBackend: { solveQubo: async () => { throw new Error("provider unavailable"); } } }
  );
  assert.equal(result.ranked_options[0].id, "candidate");
  assert.equal(result.optimization_benchmark.quantum_backend_status, "provider_error");
  assert.equal(result.optimization_benchmark.quantum_hardware_used, false);
});

test("information theory measures uncertainty before and after evidence", async () => {
  const assessment = await buildIntelligenceAssessment([{ id: "x", confidence: 0.7 }], {
    hypotheses: [{ id: "delay", prior: 0.5 }, { id: "churn", prior: 0.5 }],
    hypothesis_observations: [{ likelihoods: { delay: 0.9, churn: 0.1 } }]
  });
  assert.equal(shannonEntropy([0.5, 0.5]), 1);
  assert.ok(assessment.hypotheses.information_gain_bits > 0);
  assert.ok(assessment.hypotheses.entropy_after_bits < assessment.hypotheses.entropy_before_bits);
});

test("pipeline refuses to select an action that violates the resource budget", async () => {
  const result = await runPipeline({ question: "Choose the next action", data: { resource_budget: 0 } }, {
    proposeOptions: async () => [{ id: "costly", title: "Costly action", confidence: 0.99, resource_cost: 5, action: { type: "task.create" } }]
  });
  assert.equal(result.status, "no_action_warranted");
  assert.deepEqual(result.intelligence.portfolio.selected_ids, []);
});
