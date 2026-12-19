import test from "node:test";
import assert from "node:assert/strict";
import { AdaptiveStrategySelector } from "../research/exp-001-adaptive/controller.js";
import { createSearchTask, runSearch, verifySearchResult } from "../research/exp-001-adaptive/search-environment.js";
import { runExp001 } from "../research/exp-001-adaptive/benchmark.js";
test("adaptive selector learns from verified outcomes and rejects unverified updates", () => {
  const selector = new AdaptiveStrategySelector({ epsilon: 0, random: () => 0 });
  const context = { branchingBand: "narrow", depthBand: "shallow", heuristicBand: "reliable" };
  for (let i = 0; i < 20; i += 1) {
    selector.observe({ context, strategy: "breadth_first", reward: 1, verified: true });
    selector.observe({ context, strategy: "depth_first", reward: 0, verified: true });
  }
  assert.equal(selector.select(context), "breadth_first");
  assert.throws(() => selector.observe({ context, strategy: "depth_first", reward: 1, verified: false }), /Unverified/);
});
test("policy snapshot restores learned posterior state", () => {
  const context = { branchingBand: "wide", depthBand: "deep", heuristicBand: "noisy" };
  const selector = new AdaptiveStrategySelector({ epsilon: 0, random: () => 0 });
  selector.observe({ context, strategy: "heuristic_best_first", reward: 1, verified: true });
  const restored = new AdaptiveStrategySelector({ epsilon: 0, random: () => 0, snapshot: selector.snapshot() });
  assert.equal(restored.select(context), "heuristic_best_first");
});
test("search result is checked against hidden planted goal state", () => {
  const task = createSearchTask(17, { branching: 2, depth: 4, heuristicNoise: 0 });
  assert.equal(Object.hasOwn(task, "goalPath"), false);
  const result = runSearch(task, "heuristic_best_first", 100);
  assert.equal(verifySearchResult(task, result, 100), true);
  assert.equal(verifySearchResult(task, { ...result, path: [9, 9, 9, 9] }, 100), false);
});
test("EXP-001 produces reproducible held-out comparisons", () => {
  const config = { trainEpisodes: 60, testEpisodes: 30, budget: 80, seed: 1234 };
  const first = runExp001(config), second = runExp001(config);
  assert.deepEqual(first.heldOut, second.heldOut);
  assert.equal(first.heldOut.adaptive.episodes, 30);
  assert.equal(first.heldOut.trainingSelectedFixed.episodes, 30);
  assert.equal(first.heldOut.random.episodes, 30);
});
