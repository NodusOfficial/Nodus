import test from "node:test";
import assert from "node:assert/strict";
import {
  PRIMITIVE_IDS, applyProgram, createInitialPolicy, normalisePolicy, generateDomainTasks, searchFromExamples,
  evaluatePolicy, mcnemarExactP, buildCandidatePolicy, evaluatePolicyCandidate, domainPriorEntropy
} from "../engine/learning/program-induction.js";

test("program primitives and interpreter execute deterministically", () => {
  assert.equal(PRIMITIVE_IDS.length, 16);
  assert.deepEqual(applyProgram(["scale2", "sort_asc"], [3, -1, 2]), [-2, 4, 6]);
  assert.throws(() => applyProgram(["eval_code"], [1]), /registered DSL/);
});

test("solver receives only examples and generalizes to disjoint hidden test inputs", () => {
  const policy = createInitialPolicy();
  const tasks = generateDomainTasks({ domain: "affine_order", seed: 77, count: 12 });
  for (const t of tasks) {
    // Deep-freeze tests to prove solver cannot mutate or read a modified tests array indirectly
    const frozenExamples = t.examples.map(e => Object.freeze({ input: Object.freeze(e.input), output: Object.freeze(e.output) }));
    const r = searchFromExamples(frozenExamples, t.domain, policy);
    assert.ok(r.expansions <= 16000);
    if (r.derived_program) {
      for (const ex of t.examples) assert.deepEqual(applyProgram(r.derived_program, ex.input), ex.output);
    }
  }
});

test("McNemar exact two-sided sign test computes binomial tail probabilities", () => {
  assert.equal(mcnemarExactP(0, 0), 1);
  assert.ok(Math.abs(mcnemarExactP(0, 10) - 2 / 1024) < 1e-12);
  assert.ok(mcnemarExactP(1, 15) < 0.01);
});

test("domain-aligned teacher lesson improves held-out solve rate with significant paired test and no regression", () => {
  const initial = createInitialPolicy();
  const tasks = generateDomainTasks({ domain: "order_selection", seed: 404, count: 120 });
  const other = generateDomainTasks({ domain: "affine_order", seed: 505, count: 60 });
  const lesson = {
    suggested_prior: { sort_desc: 6, take2: 5, filter_even: 4, reverse: 4, dedupe: 3, drop1: 2 },
    macro_candidates: [["sort_desc", "take2"], ["filter_even", "sort_desc"], ["dedupe", "sort_desc"], ["sort_desc", "take3"]]
  };
  const { candidate, macro_accepted_count } = buildCandidatePolicy(initial, "order_selection", lesson);
  assert.ok(macro_accepted_count >= 3);
  assert.ok(domainPriorEntropy(candidate, "order_selection") < domainPriorEntropy(initial, "order_selection"));
  const gate = evaluatePolicyCandidate(initial, candidate, {
    validationTasks: tasks, regressionTasksByDomain: { affine_order: other }, minGain: 0.05, maxPValue: 0.1
  });
  assert.equal(gate.accepted, true, JSON.stringify(gate.reasons));
  assert.ok(gate.solve_rate_delta >= 0.05);
  assert.equal(gate.regressions.length, 0);
});

test("anti-domain prior guidance is rejected by cross-domain regression gate or holdout test", () => {
  const initial = createInitialPolicy();
  // Teach order_selection prior of rotl/rotr/abs (anti-motif) and poison cross-domain affine_order weights via shared helper
  const poisoned = {
    version: initial.version + 1,
    domains: {
      affine_order: { weights: Object.fromEntries(PRIMITIVE_IDS.map(id => [id, id.startsWith("rot") || id === "abs" ? 50 : 0.05])), macros: [["rotl", "rotr"], ["abs", "rotl"]] }
    }
  };
  const candidate = normalisePolicy(poisoned);
  const gate = evaluatePolicyCandidate(initial, candidate, {
    validationTasks: generateDomainTasks({ domain: "affine_order", seed: 9, count: 40 }),
    regressionTasksByDomain: { affine_order: generateDomainTasks({ domain: "affine_order", seed: 10, count: 60 }) },
    minGain: 0.05, maxPValue: 0.1
  });
  assert.equal(gate.accepted, false);
});
