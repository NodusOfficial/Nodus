import test from "node:test";
import assert from "node:assert/strict";
import { runRepresentationExperiment, runTemporalPredictionExperiment, runCausalInterventionExperiment, runMemoryRetrievalExperiment, runVerifiedCausalCorrectionExperiment } from "../engine/substrate-experiments.js";
import { runCompositionalGeneralizationExperiment } from "../engine/compositional-generalization.js";
import { RESEARCH_AGENDA } from "../engine/research-planner.js";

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


test("randomized intervention recovers a known effect under synthetic confounding", () => {
  const result = runCausalInterventionExperiment({ samples: 12000, seed: 43 });
  assert.equal(result.verified, true);
  assert.ok(result.evidence.randomized_absolute_error < result.evidence.observational_absolute_error);
  assert.ok(result.evidence.randomized_absolute_error < 0.1);
  assert.equal(result.evidence.known_causal_effect, 2);
});

test("causal experiment is reproducible and sample-bounded", () => {
  const a = runCausalInterventionExperiment({ samples: 12000, seed: 43 });
  const b = runCausalInterventionExperiment({ samples: 12000, seed: 43 });
  assert.deepEqual(a.evidence, b.evidence);
  const bounded = runCausalInterventionExperiment({ samples: 100000, seed: 43 });
  assert.equal(bounded.parameters.samples_per_cohort, 50000);
});


test("scheduled research cycles receive deterministic but distinct seeds", async () => {
  const { deriveCycleSeeds } = await import("../engine/substrate-experiments.js");
  const first = deriveCycleSeeds(1);
  assert.deepEqual(first, deriveCycleSeeds(1));
  assert.notDeepEqual(first, deriveCycleSeeds(2));
  assert.equal(new Set(Object.values(first)).size, 5);
  assert.equal(first.correction, deriveCycleSeeds(1).correction);
  assert.throws(() => deriveCycleSeeds(0), /positive safe integer/);
});


test("research scheduler accepts only hourly UTC boundaries", async () => {
  const { isHourlyBoundary } = await import("../engine/schedule-policy.js");
  assert.equal(isHourlyBoundary(Date.parse("2026-12-23T16:00:00Z")), true);
  assert.equal(isHourlyBoundary(Date.parse("2026-12-23T16:01:00Z")), false);
  assert.equal(isHourlyBoundary("not-a-time"), false);
});


test("provenance and temporal filters reject stale, future and unauthorised memories", () => {
  const result = runMemoryRetrievalExperiment({ queries: 128, seed: 71 });
  assert.equal(result.verified, true);
  assert.equal(result.evidence.guarded_accuracy, 1);
  assert.equal(result.evidence.guarded_temporal_violations, 0);
  assert.equal(result.evidence.guarded_access_violations, 0);
  assert.equal(result.evidence.guarded_missing_provenance, 0);
  assert.ok(result.evidence.baseline_temporal_violations + result.evidence.baseline_access_violations > 0);
  assert.ok(result.evidence.guarded_accuracy > result.evidence.baseline_accuracy);
});

test("memory retrieval experiment is deterministic and bounded", () => {
  const a = runMemoryRetrievalExperiment({ queries: 64, seed: 71 });
  const b = runMemoryRetrievalExperiment({ queries: 64, seed: 71 });
  assert.deepEqual(a.evidence, b.evidence);
  assert.equal(a.parameters.total_records, 256);
  assert.equal(runMemoryRetrievalExperiment({ queries: 9999 }).parameters.query_count, 512);
});


test("compositional generalization is part of the executable research agenda", () => {
  const result = runCompositionalGeneralizationExperiment({ seed: 19001, examplesPerPrimitive: 16, testCases: 500 });
  assert.equal(result.verified, true);
  assert.equal(result.metrics.inferred_primitive_count, 8);
  assert.equal(result.metrics.candidate_exact_accuracy, 1);
  assert.equal(result.metrics.lookup_baseline_exact_accuracy, 0);
  assert.ok(RESEARCH_AGENDA.some(item => item.id === "compositional-generalization" && item.experiment === result.experiment && item.executable));
});


test("VISHN-R001 stores only verified corrections and reduces later intervention cost", () => {
  const result = runVerifiedCausalCorrectionExperiment({ episodes: 300, seed: 20261226 });
  assert.equal(result.experiment, "VISHN-R001-verified-intervention-self-correction");
  assert.equal(result.verified, true);
  assert.equal(result.evidence.verified_correction_recovery_rate, 1);
  assert.equal(result.evidence.verified_associations_stored, 3);
  assert.equal(result.evidence.unverified_updates, 0);
  assert.ok(result.evidence.late_mean_interventions < result.evidence.early_mean_interventions);
  assert.equal(result.evidence.held_out_generalisation, false);
});

test("VISHN-R001 is deterministic and bounds the episode budget", () => {
  const a = runVerifiedCausalCorrectionExperiment({ episodes: 300, seed: 101 });
  const b = runVerifiedCausalCorrectionExperiment({ episodes: 300, seed: 101 });
  assert.deepEqual(a.evidence, b.evidence);
  assert.equal(runVerifiedCausalCorrectionExperiment({ episodes: 99999, seed: 101 }).parameters.episodes, 3000);
});
