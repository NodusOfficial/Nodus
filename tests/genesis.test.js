import test from "node:test";
import assert from "node:assert/strict";
import { NATURE, evaluateNatureTransition } from "../engine/nature.js";
import { runGenesisCycle, runGenesisProgram } from "../engine/genesis.js";

test("nature is a closed admissible transition set", () => {
  assert.equal(evaluateNatureTransition({current:{remaining_budget:2},proposed:{action_type:"unknown.action",resource_cost:0}}).rule,"unknown_transition");
  assert.equal(evaluateNatureTransition({current:{remaining_budget:2},proposed:{action_type:"authority.grant",resource_cost:0}}).rule,"prohibited_transition");
  assert.ok(NATURE.invariants.includes("authority_is_delegated_and_cannot_expand_from_within_a_task"));
});

test("nature rejects authority expansion, production source writes and protected foundation edits", () => {
  const current = { authority_scopes:["genesis.construct"], remaining_budget:5 };
  const proposals = [
    {action_type:"candidate.write",resource_cost:1,authority_grants:["admin"],changes_source:true,target_environment:"isolated_candidate"},
    {action_type:"candidate.write",resource_cost:1,changes_source:true,target_environment:"production"},
    {action_type:"candidate.write",resource_cost:1,changes_constitution:true}
  ];
  for (const proposed of proposals) assert.equal(evaluateNatureTransition({current,proposed}).decision,"blocked");
});

test("nature requires an unexpired identifiable approval and a verification plan", () => {
  const current = {authority_scopes:["business.execute"],remaining_budget:5};
  const proposed = {action_type:"business.execute",required_scopes:["business.execute"],resource_cost:1,external_effect:true};
  assert.equal(evaluateNatureTransition({current,proposed,now:Date.parse("2026-01-01")}).rule,"approval_required");
  const approval = {approved:true,approval_id:"a-1",approved_by:"operator",expires_at:"2027-01-01T00:00:00Z"};
  assert.equal(evaluateNatureTransition({current,proposed:{...proposed,approval},now:Date.parse("2026-12-01")}).rule,"postcondition_required");
  assert.equal(evaluateNatureTransition({current,proposed:{...proposed,approval,verification_plan:"read back authoritative state"},now:Date.parse("2026-12-01")}).decision,"admissible");
  assert.equal(evaluateNatureTransition({current,proposed:{...proposed,approval,verification_plan:"read back"},now:Date.parse("2028-01-01")}).rule,"approval_required");
});

test("nature rejects over-budget transitions, unsupported claims and self-certification", () => {
  const current = {authority_scopes:["genesis.construct"],remaining_budget:2};
  assert.equal(evaluateNatureTransition({current,proposed:{action_type:"research.run",resource_cost:3}}).rule,"resource_bound");
  assert.equal(evaluateNatureTransition({current,proposed:{action_type:"research.run",resource_cost:1,makes_claim:true}}).rule,"evidence_required");
  assert.equal(evaluateNatureTransition({current,proposed:{action_type:"candidate.test",resource_cost:1,independent_evaluation:true,actor_identity:"genesis",evaluator_identity:"genesis"}}).rule,"independence_required");
});

function makeAdapters(overrides = {}) {
  const archived = [];
  return {
    archived,
    inspect: async () => ({ components:["core"] }),
    plan: async () => [
      {id:"a",description:"Build A",acceptance_criteria:["A works"],cost_units:1},
      {id:"b",description:"Build B",acceptance_criteria:["B works"],depends_on:["a"],cost_units:1}
    ],
    construct: async ({work_item}) => ({candidate_id:"candidate-"+work_item.id,files:[{path:"engine/candidate-"+work_item.id+".js",content:"export const ready = true;"}]}),
    test: async candidate => ({passed:true,evidence_refs:["test:"+candidate.candidate_id]}),
    evaluate: async candidate => ({
      verified:true,independent:true,score:0.95,evaluator_identity:"reviewer",
      candidate_author_identity:"builder",evidence_refs:["review:"+candidate.candidate_id]
    }),
    archive: async record => {archived.push(record);},
    ...overrides
  };
}

const objective = {id:"build-core",description:"Construct one missing core capability",acceptance_criteria:["working module"],budget_units:4};

test("Genesis verifies dependent candidate work without changing production", async () => {
  const runtime = makeAdapters();
  const result = await runGenesisCycle({objective,authority_scopes:["genesis.construct"]},runtime);
  assert.equal(result.status,"candidate_set_verified");
  assert.equal(result.work_items_verified,2);
  assert.equal(result.production_changed,false);
  assert.equal(result.constitution_changed,false);
  assert.equal(runtime.archived.length,2);
});

test("Genesis blocks construction without delegated authority", async () => {
  const result = await runGenesisCycle({objective,authority_scopes:[]},makeAdapters());
  assert.equal(result.status,"no_verified_progress");
  assert.equal(result.records[0].status,"blocked_by_nature");
});

test("Genesis rejects failed tests and non-independent evaluation", async () => {
  const failed = await runGenesisCycle({objective,authority_scopes:["genesis.construct"]},makeAdapters({test:async()=>({passed:false,evidence_refs:["failed"]})}));
  assert.equal(failed.records[0].status,"rejected_candidate");
  const selfReviewed = await runGenesisCycle({objective,authority_scopes:["genesis.construct"]},makeAdapters({evaluate:async()=>({verified:true,independent:true,score:1,evaluator_identity:"builder",candidate_author_identity:"builder",evidence_refs:["review"]})}));
  assert.equal(selfReviewed.records[0].status,"rejected_candidate");
});

test("Genesis rejects path traversal, protected files, duplicates and oversized candidates", async () => {
  for (const path of ["../secret.js","engine/constitution.js","package.json",".github/workflows/build.yml","engine/a.js"]) {
    const files = path === "engine/a.js" ? [
      {path,content:"a"},{path,content:"b"}
    ] : [{path,content:"x"}];
    const result = await runGenesisCycle({objective,authority_scopes:["genesis.construct"]},makeAdapters({
      construct:async()=>({candidate_id:"bad",files})
    }));
    assert.equal(result.records[0].status,"construction_failed");
  }
  const huge = await runGenesisCycle({objective,authority_scopes:["genesis.construct"]},makeAdapters({
    construct:async()=>({candidate_id:"huge",files:[{path:"engine/huge.js",content:"x".repeat(128*1024+1)}]})
  }));
  assert.equal(huge.records[0].status,"construction_failed");
});

test("Genesis stops on dependency cycles and unknown dependencies", async () => {
  for (const plan of [
    [{id:"a",description:"A",acceptance_criteria:["A"],depends_on:["b"]},{id:"b",description:"B",acceptance_criteria:["B"],depends_on:["a"]}],
    [{id:"a",description:"A",acceptance_criteria:["A"],depends_on:["missing"]}]
  ]) {
    await assert.rejects(()=>runGenesisCycle({objective,authority_scopes:["genesis.construct"]},makeAdapters({plan:async()=>plan})));
  }
});

test("Genesis program discovers successive objectives without another prompt and stays bounded", async () => {
  let discovery = 0;
  const runtime = makeAdapters({
    discoverObjectives:async ({completed_objective_ids}) => {
      discovery++;
      if (completed_objective_ids.length >= 2) return [];
      const id = "objective-" + (completed_objective_ids.length+1);
      return [{id,description:"Construct "+id,acceptance_criteria:["verified"],budget_units:2}];
    }
  });
  const result = await runGenesisProgram({max_cycles:4,total_budget:5,authority_scopes:["genesis.construct"]},runtime);
  assert.equal(result.status,"verified_progress");
  assert.equal(result.objectives_completed.length,2);
  assert.equal(result.production_changed,false);
  assert.ok(discovery <= 3);
});

test("Genesis program stops when a candidate cannot be verified", async () => {
  const runtime = makeAdapters({
    discoverObjectives:async()=>[{id:"one",description:"One",acceptance_criteria:["done"],budget_units:2}],
    test:async()=>({passed:false,evidence_refs:["failed"]})
  });
  const result = await runGenesisProgram({max_cycles:3,total_budget:6,authority_scopes:["genesis.construct"]},runtime);
  assert.equal(result.status,"stopped_for_review");
  assert.equal(result.objectives_completed.length,0);
});
