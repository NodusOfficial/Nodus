import test from "node:test";
import assert from "node:assert/strict";
import { runRepresentationExperiment, runTemporalPredictionExperiment } from "../engine/substrate-experiments.js";

test("representation experiment preserves results and reduces relation lookup operations", () => {
  const result = runRepresentationExperiment({ nodeCount: 96, iterations: 500, seed: 17 });
  assert.equal(result.verified, true);
  assert.equal(result.evidence.result_equivalent, true);
  assert.ok(result.evidence.indexed_edge_visits < result.evidence.flat_scan_edge_visits);
  assert.ok(result.evidence.operation_reduction > 0.9);
});

test("representation experiment is deterministic in operation counts", () => {
  const a = runRepresentationExperiment({ nodeCount: 64, iterations: 256, seed: 17 });
  const b = runRepresentationExperiment({ nodeCount: 64, iterations: 256, seed: 17 });
  assert.equal(a.evidence.flat_scan_edge_visits, b.evidence.flat_scan_edge_visits);
  assert.equal(a.evidence.indexed_edge_visits, b.evidence.indexed_edge_visits);
});

test("temporal context model beats global-frequency baseline on held-out synthetic data", () => {
  const result = runTemporalPredictionExperiment({ length: 2400, seed: 29 });
  assert.equal(result.verified, true);
  assert.equal(result.evidence.context_coverage, 1);
  assert.ok(result.evidence.contextual_accuracy > result.evidence.global_frequency_accuracy);
});

test("experiment sizes are bounded", () => {
  const result = runRepresentationExperiment({ nodeCount: 100000, iterations: 100000 });
  assert.equal(result.parameters.node_count, 1024);
  assert.equal(result.parameters.queries, 4096);
});
