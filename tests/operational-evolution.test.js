import test from "node:test";
import assert from "node:assert/strict";
import { evolveOperationalPolicy } from "../engine/operational-evolution.js";

function episodes(prefix,n=40) {
  return Array.from({length:n},(_,i)=>{
    const success=i%2===0;
    return {verified:true,attribution:"direct",success,priority_score:success?0.9:0.1,
      confidence:0.9,evidence_ref:prefix+":"+i};
  });
}
test("evolution proposes a holdout-tested policy without changing live policy",()=>{
  const r=evolveOperationalPolicy({current_policy:{version:"1",priority_threshold:0.99,confidence_floor:0.5,max_actions:3},
    training_history:episodes("train"),holdout_history:episodes("holdout"),
    evaluator_version:"balanced-accuracy-v1",min_samples:20,mutation_step:0.1,required_holdout_gain:0.01});
  assert.equal(r.status,"candidate_passed_holdout");
  assert.equal(r.live_policy_changed,false);
  assert.ok(r.candidate_policy);
  assert.ok(r.candidates_evaluated>0);
});
test("overlapping evidence references invalidate holdout",()=>{
  const r=evolveOperationalPolicy({current_policy:{priority_threshold:0.5},
    training_history:episodes("shared"),holdout_history:episodes("shared"),
    evaluator_version:"v1",min_samples:20});
  assert.equal(r.status,"rejected_holdout_contamination");
});
test("unverified examples cannot satisfy evidence threshold",()=>{
  const r=evolveOperationalPolicy({current_policy:{priority_threshold:0.5},
    training_history:episodes("train").map(x=>({...x,verified:false})),
    holdout_history:episodes("holdout"),evaluator_version:"v1",min_samples:20});
  assert.equal(r.status,"insufficient_evidence");
});
test("archive candidates record the evaluator version",()=>{
  const r=evolveOperationalPolicy({current_policy:{priority_threshold:0.99,confidence_floor:0.5,max_actions:3},
    training_history:episodes("train"),holdout_history:episodes("holdout"),
    evaluator_version:"frozen-evaluator-2026-12",min_samples:20,mutation_step:0.1});
  assert.ok(r.archive.length>0);
  assert.ok(r.archive.every(x=>x.evaluator_version==="frozen-evaluator-2026-12"));
});
