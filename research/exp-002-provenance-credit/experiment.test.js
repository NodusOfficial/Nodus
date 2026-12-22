import test from "node:test";
import assert from "node:assert/strict";
import { runExperiment } from "./experiment.js";

test("EXP-002 is deterministic for a fixed protocol", () => {
  const a = runExperiment({ seeds: 3, trainSteps: 100, holdoutSteps: 40, maxDelay: 4 });
  const b = runExperiment({ seeds: 3, trainSteps: 100, holdoutSteps: 40, maxDelay: 4 });
  assert.deepEqual(a, b);
});
test("EXP-002 compares all declared baselines on equal decision counts", () => {
  const result = runExperiment({ seeds: 2, trainSteps: 50, holdoutSteps: 20, maxDelay: 3 });
  assert.deepEqual(Object.keys(result.summary), ["fixed", "pooled", "contextual"]);
  for (const row of result.rows) assert.equal(row.decisions, 20);
});
test("EXP-002 rejects invalid protocol settings", () => {
  assert.throws(() => runExperiment({ seeds: 0 }));
  assert.throws(() => runExperiment({ maxDelay: -1 }));
});
