import test from "node:test";
import assert from "node:assert/strict";
import { coordinateGuestObjective } from "../engine/guest-coordinator.js";

test("coordinator runs bounded specialist workers without inventing commitments",()=>{
 const result=coordinateGuestObjective({
  objective:"Review customer renewals and identify missing contract information.",
  context:"Small account team; owner not assigned.",
  assetType:"customer_renewal_management",
  evidence:[],
  interpretation:{mode:"workers_ai_assisted",missing_information:["Authoritative renewal date","Named owner"]}
 });
 assert.deepEqual(result.worker_trace.map(item=>item.worker),["evidence","business_context","commitment","risk","verification","evaluation"]);
 assert.equal(result.operational_state.verification_status,"unverified");
 assert.equal(result.operational_state.commitments.verified_commitments.length,0);
 assert.equal(result.operational_state.risks.assessment,"qualitative");
 assert.ok(result.operational_state.risks.risks.some(item=>item.type==="evidence_gap"));
 assert.equal(result.operational_state.verification.verified_claim_count,0);
 assert.equal(result.operational_state.evaluation.observed_outcome,null);
});

test("source attachment is recorded as reported evidence, not verification",()=>{
 const result=coordinateGuestObjective({
  objective:"Review customer renewals.",
  assetType:"customer_renewal_management",
  evidence:[{id:"ev-1",title:"Policy excerpt",content:"Review renewals ninety days before expiry."}],
  interpretation:{mode:"workers_ai_assisted",missing_information:["Contract-specific renewal date"]}
 });
 assert.equal(result.operational_state.evidence.source_count,1);
 assert.equal(result.operational_state.evidence.verified_source_count,0);
 assert.equal(result.operational_state.evidence.provenance,"user_reported");
 assert.equal(result.operational_state.verification.business_facts,"unverified");
 assert.equal(result.operational_state.commitments.verified_commitments.length,0);
});
