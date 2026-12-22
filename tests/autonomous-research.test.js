import test from "node:test";
import assert from "node:assert/strict";
import { identifyResearchGaps, runAutonomousResearchCycle } from "../engine/autonomous-research.js";

test("discovers capability gaps and unresolved failures without duplicating identities", () => {
  const gaps = identifyResearchGaps({
    self_model: { capabilities: [
      { id: "language", label: "Language reasoning", mode: "not_implemented" },
      { id: "ops", label: "Operations", mode: "implemented" },
      { id: "storage", label: "Storage", mode: "degraded" }
    ] },
    open_questions: [{ id: "q1", question: "Can state recovery be improved?", severity: "high" }],
    failures: [
      { id: "f1", summary: "Recovery failed", resolved: false },
      { id: "f2", summary: "Old failure", resolved: true }
    ]
  });
  assert.deepEqual(gaps.map(g => g.id), ["capability:storage", "failure:f1", "q1", "capability:language"]);
});

test("retrieves and preserves source metadata without claiming verification", async () => {
  let persisted;
  const record = await runAutonomousResearchCycle({
    now: "2026-12-22T12:00:00.000Z",
    self_model: { capabilities: [{ id: "research", label: "Independent research", mode: "partial" }] }
  }, {
    searchSources: async (query, options) => {
      assert.match(query, /Independent research/);
      assert.equal(options.limit, 5);
      return [{ title: "Research systems survey", doi: "10.1234/example", authors: ["A. Author"], abstract: "A short abstract." }];
    },
    persist: async value => { persisted = value; }
  });
  assert.equal(record.status, "completed");
  assert.equal(record.sources_retrieved, 1);
  assert.equal(record.sources[0].source_id, "doi:10.1234/example");
  assert.equal(record.sources[0].epistemic_status, "retrieved_unverified");
  assert.equal(record.hypotheses[0].status, "needs_operationalisation");
  assert.equal(record.production_changed, false);
  assert.equal(persisted.cycle_id, record.cycle_id);
});

test("runs only a registered experiment with an explicit measurable protocol", async () => {
  let ran = false;
  const record = await runAutonomousResearchCycle({
    now: "2026-12-22T12:00:00.000Z",
    open_questions: [{
      id: "q2", question: "Does method A improve recovery?",
      metric: "recovery_rate", baseline: 0.7, target: 0.8,
      protocol: "Run the fixed recovery fixture suite.", experiment_id: "recovery-exp"
    }]
  }, {
    searchSources: async () => [],
    experiments: [{
      id: "recovery-exp", hypothesis: "Recovery improves under method A.",
      run: async () => { ran = true; return { recovered: 8 }; },
      evaluate: async observation => ({
        verified: observation.recovered === 8, score: 0.8,
        evidence_refs: ["fixture:recovery-v1"], evaluator: "recovery-evaluator-v1"
      })
    }],
    persist: async () => {}
  });
  assert.equal(ran, true);
  assert.equal(record.hypotheses[0].status, "ready_for_registered_experiment");
  assert.equal(record.experiment_results.length, 1);
  assert.equal(record.experiment_results[0].result.experiments_verified, 1);
});

test("records provider failures and still persists the cycle", async () => {
  let persisted = false;
  const record = await runAutonomousResearchCycle({
    open_questions: [{ id: "q3", question: "Can this be measured?" }]
  }, {
    searchSources: async () => { throw new Error("provider unavailable"); },
    persist: async () => { persisted = true; }
  });
  assert.equal(record.status, "partially_completed");
  assert.equal(record.failures[0].error, "provider unavailable");
  assert.equal(persisted, true);
});

test("requires retrieval and durable persistence adapters", async () => {
  await assert.rejects(() => runAutonomousResearchCycle({}, {}), /searchSources/);
  await assert.rejects(() => runAutonomousResearchCycle({}, { searchSources: async () => [] }), /persist/);
});
