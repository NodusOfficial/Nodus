import test from "node:test";
import assert from "node:assert/strict";
import { evaluateNatureTransition } from "../engine/nature.js";
import { runGenesisCycle } from "../engine/genesis.js";

test("nature rejects authority expansion and protected-foundation changes", () => {
  for (const proposed of [
    { action_type: "authority.grant", resource_cost: 0 },
    { action_type: "candidate.write", resource_cost: 1, authority_grants: ["admin"], changes_source: true, target_environment: "isolated_candidate" },
    { action_type: "candidate.write", resource_cost: 1, changes_constitution: true }
  ]) {
    assert.equal(evaluateNatureTransition({
      current: { authority_scopes: ["genesis.construct"], remaining_budget: 5 },
      proposed
    }).decision, "blocked");
  }
});

test("nature requires approval and verification for consequential transitions", () => {
  const current = { authority_scopes: ["business.execute"], remaining_budget: 5 };
  const base = { action_type: "business.execute", required_scopes: ["business.execute"], resource_cost: 1, external_effect: true };
  assert.equal(evaluateNatureTransition({ current, proposed: base }).rule, "approval_required");
  assert.equal(evaluateNatureTransition({ current, proposed: {
    ...base, approval: { approved: true, approval_id: "approval-1", approved_by: "owner", expires_at: "2099-01-01T00:00:00.000Z" }
  }}).rule, "postcondition_required");
  assert.equal(evaluateNatureTransition({ current, proposed: {
    ...base, approval: { approved: true, approval_id: "approval-1", approved_by: "owner", expires_at: "2099-01-01T00:00:00.000Z" }, verification_plan: "Check authoritative ledger"
  }}).decision, "admissible");
});

test("nature rejects missing evidence, self-verification and excess resource use", () => {
  const current = { authority_scopes: ["genesis.construct"], remaining_budget: 2 };
  assert.equal(evaluateNatureTransition({ current, proposed: {
    action_type: "research.run", resource_cost: 1, makes_claim: true
  }}).rule, "evidence_required");
  assert.equal(evaluateNatureTransition({ current, proposed: {
    action_type: "candidate.test", resource_cost: 1, independent_evaluation: true,
    actor_identity: "genesis", evaluator_identity: "genesis"
  }}).rule, "independence_required");
  assert.equal(evaluateNatureTransition({ current, proposed: {
    action_type: "candidate.test", resource_cost: 3
  }}).rule, "resource_bound");
});

function adapters(overrides = {}) {
  const archived = [];
  return {
    archived,
    inspect: async () => ({ components: ["core"] }),
    plan: async () => [
      { id: "a", description: "Build module A", acceptance_criteria: ["A works"], cost_units: 1 },
      { id: "b", description: "Build module B", acceptance_criteria: ["B works"], depends_on: ["a"], cost_units: 1 }
    ],
    construct: async ({ work_item }) => ({
      candidate_id: "candidate-" + work_item.id,
      files: [{ path: "engine/candidate-" + work_item.id + ".js", content: "export const ready = true;" }]
    }),
    test: async candidate => ({ passed: true, evidence_refs: ["test:" + candidate.candidate_id] }),
    evaluate: async candidate => ({
      verified: true, independent: true, score: 0.95,
      evaluator_identity: "independent-evaluator",
      candidate_author_identity: "genesis-builder",
      evidence_refs: ["review:" + candidate.candidate_id]
    }),
    archive: async record => { archived.push(record); },
    ...overrides
  };
}

test("Genesis constructs and verifies dependent candidate work without changing production", async () => {
  const runtime = adapters();
  const result = await runGenesisCycle({
    objective: { id: "build-core", description: "Construct a missing core capability", acceptance_criteria: ["working module"], budget_units: 4 },
    authority_scopes: ["genesis.construct"]
  }, runtime);
  assert.equal(result.status, "candidate_set_verified");
  assert.equal(result.work_items_verified, 2);
  assert.equal(result.production_changed, false);
  assert.equal(result.constitution_changed, false);
  assert.equal(runtime.archived.length, 2);
});

test("Genesis refuses to construct when its delegated scope is absent", async () => {
  const runtime = adapters();
  const result = await runGenesisCycle({
    objective: { id: "build-core", description: "Construct a missing core capability", acceptance_criteria: ["working module"], budget_units: 4 },
    authority_scopes: []
  }, runtime);
  assert.equal(result.status, "no_verified_progress");
  assert.equal(result.records[0].status, "blocked_by_nature");
});

test("Genesis never accepts failed tests or non-independent evaluation", async () => {
  const runtime = adapters({
    test: async () => ({ passed: false, evidence_refs: ["test:failed"] })
  });
  const result = await runGenesisCycle({
    objective: { id: "build-core", description: "Construct a missing core capability", acceptance_criteria: ["working module"], budget_units: 4 },
    authority_scopes: ["genesis.construct"]
  }, runtime);
  assert.equal(result.work_items_verified, 0);
  assert.equal(result.records[0].status, "rejected_candidate");
});

test("Genesis rejects attempts to alter constitutional files", async () => {
  const runtime = adapters({
    construct: async () => ({
      candidate_id: "candidate-bad",
      files: [{ path: "engine/constitution.js", content: "export const compromised = true;" }]
    })
  });
  const result = await runGenesisCycle({
    objective: { id: "build-core", description: "Construct a missing core capability", acceptance_criteria: ["working module"], budget_units: 4 },
    authority_scopes: ["genesis.construct"]
  }, runtime);
  assert.equal(result.records[0].status, "construction_failed");
  assert.match(result.records[0].error, /protected/);
});

test("Genesis rejects cyclic dependency plans", async () => {
  const runtime = adapters({
    plan: async () => [
      { id: "a", description: "A", acceptance_criteria: ["A"], depends_on: ["b"] },
      { id: "b", description: "B", acceptance_criteria: ["B"], depends_on: ["a"] }
    ]
  });
  await assert.rejects(() => runGenesisCycle({
    objective: { id: "build-core", description: "Construct a missing core capability", acceptance_criteria: ["working module"] },
    authority_scopes: ["genesis.construct"]
  }, runtime), /dependency cycle/);
});
