import test from "node:test";
import assert from "node:assert/strict";
import { runConstitutionalResearchCycle } from "../engine/research-cycle.js";

test("records verified evidence from a bounded registered experiment", async () => {
  const result = await runConstitutionalResearchCycle({ budget_units: 2 }, {
    experiments: [{
      id: "exp-1", hypothesis: "The revised threshold reduces false positives.", cost_units: 2,
      run: async () => ({ false_positives: 1 }),
      evaluate: async observation => ({
        verified: observation.false_positives === 1, score: 0.9,
        evidence_refs: ["holdout:1"], evaluator: "fixed-v1"
      })
    }]
  });
  assert.equal(result.status, "evidence_accumulated");
  assert.equal(result.experiments_verified, 1);
  assert.equal(result.production_policy_changed, false);
  assert.equal(result.source_changed, false);
});

test("does not weaken non-negotiable laws", async () => {
  await assert.rejects(() => runConstitutionalResearchCycle({
    laws: { allow_source_mutation: true }
  }), /cannot be weakened/);
});

test("defers work when the finite budget is exhausted", async () => {
  const result = await runConstitutionalResearchCycle({ budget_units: 1 }, {
    experiments: [
      { id: "a", hypothesis: "A", cost_units: 1, run: async () => ({}), evaluate: async () => ({ verified: false }) },
      { id: "b", hypothesis: "B", cost_units: 1, run: async () => ({}), evaluate: async () => ({ verified: false }) }
    ]
  });
  assert.equal(result.archive[1].status, "budget_deferred");
  assert.equal(result.budget_units_spent, 1);
});

test("rejects duplicate experiment identities and missing evidence", async () => {
  const exp = { id: "same", hypothesis: "H", run: async () => ({}), evaluate: async () => ({ verified: true, score: 1, evidence_refs: [] }) };
  await assert.rejects(() => runConstitutionalResearchCycle({}, { experiments: [exp, exp] }), /unique/);
  const result = await runConstitutionalResearchCycle({}, { experiments: [exp] });
  assert.equal(result.experiments_verified, 0);
});
