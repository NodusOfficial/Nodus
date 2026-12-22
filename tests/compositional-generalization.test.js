import test from "node:test";
import assert from "node:assert/strict";
import { runCompositionalGeneralizationExperiment } from "../engine/compositional-generalization.js";

test("EXP-003 infers hidden primitives and composes them on held-out programs",()=>{
  const result=runCompositionalGeneralizationExperiment({seed:73,examplesPerPrimitive:16,testCases:400});
  assert.equal(result.metrics.inferred_primitive_count,8);
  assert.equal(result.metrics.candidate_exact_accuracy,1);
  assert.equal(result.metrics.lookup_baseline_exact_accuracy,0);
  assert.equal(result.verified,true);
});

test("EXP-003 is reproducible for fixed settings",()=>{
  const options={seed:91,examplesPerPrimitive:12,testCases:100};
  assert.deepEqual(runCompositionalGeneralizationExperiment(options),runCompositionalGeneralizationExperiment(options));
});

test("EXP-003 bounds requested work",()=>{
  const result=runCompositionalGeneralizationExperiment({seed:1,examplesPerPrimitive:1000,testCases:10000});
  assert.equal(result.parameters.examples_per_primitive,64);
  assert.equal(result.parameters.heldout_programs,5000);
});

test("EXP-003 rejects non-integer seeds",()=>{
  assert.throws(()=>runCompositionalGeneralizationExperiment({seed:1.5}),/seed must be an integer/);
});
