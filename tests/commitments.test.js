import test from "node:test";
import assert from "node:assert/strict";
import { createCommitment, normalizeCommitmentEvidence, transitionCommitment, assessCommitment } from "../engine/commitments.js";

const now=new Date("2026-12-15T12:00:00.000Z");

test("commitments are first-class records with validated fields",()=>{
 const c=createCommitment({title:"Send proposal",priority:"high",owner:"Sales lead",deadline:"2026-12-18",opportunity_id:"opp-1",confidence:0.7},{valueOf:()=>now.valueOf()});
 assert.equal(c.title,"Send proposal");
 assert.equal(c.status,"created");
 assert.equal(c.opportunity_id,"opp-1");
 assert.equal(c.priority,"high");
 assert.throws(()=>createCommitment({title:""}),/title is required/);
 assert.throws(()=>createCommitment({title:"Bad",confidence:2}),/confidence/);
 assert.throws(()=>createCommitment({title:"Bad",priority:"immediate"}),/priority/);
});

test("evidence is typed, source-attributed and timestamped",()=>{
 const e=normalizeCommitmentEvidence({evidence_type:"source",source_type:"meeting",source_ref:"meeting-42",description:"Customer requested proposal by Friday."},now);
 assert.equal(e.source_type,"meeting");
 assert.equal(e.source_ref,"meeting-42");
 assert.equal(e.observed_at,now.toISOString());
 assert.throws(()=>normalizeCommitmentEvidence({description:""}),/description is required/);
});

test("state machine rejects skipped and invalid transitions",()=>{
 const c=createCommitment({title:"Resolve customer issue"},now);
 assert.equal(transitionCommitment(c,"observed",{now}).status,"observed");
 assert.throws(()=>transitionCommitment(c,"verified",{now}),/Transition not allowed/);
 assert.throws(()=>transitionCommitment({...c,status:"active"},"completed",{now}),/outcome is required/);
});

test("completion requires an outcome and verification requires evidence",()=>{
 const c={...createCommitment({title:"Deliver milestone"},now),status:"active"};
 const completed=transitionCommitment(c,"completed",{outcome:"Milestone accepted by operator",now});
 assert.equal(completed.completed_at,now.toISOString());
 assert.throws(()=>transitionCommitment(completed,"verified",{evidence:[],now}),/requires completion or verification evidence/);
 const proof=normalizeCommitmentEvidence({evidence_type:"verification",source_type:"document",description:"Acceptance record reviewed."},now);
 const verified=transitionCommitment(completed,"verified",{evidence:[proof],now});
 assert.equal(verified.status,"verified");
 assert.equal(verified.verified_at,now.toISOString());
});

test("contradicting evidence blocks verification",()=>{
 const completed={...createCommitment({title:"Collect invoice"},now),status:"completed"};
 const contradiction=normalizeCommitmentEvidence({evidence_type:"contradicting",description:"Payment has not cleared."},now);
 const proof=normalizeCommitmentEvidence({evidence_type:"completion",description:"Invoice marked paid."},now);
 assert.throws(()=>transitionCommitment(completed,"verified",{evidence:[proof,contradiction],now}),/Contradicting evidence/);
});

test("risk assessment distinguishes overdue, blocked and unsupported beliefs",()=>{
 const c={...createCommitment({title:"Renew contract",deadline:"2026-12-10",priority:"critical"},now),status:"active",id:"c-1"};
 const overdue=assessCommitment(c,[],now);
 assert.equal(overdue.overdue,true);
 assert.equal(overdue.risk_level,"critical");
 assert.equal(overdue.confidence_ceiling,0);
 const evidence=normalizeCommitmentEvidence({evidence_type:"source",source_type:"crm",description:"CRM renewal record."},now);
 const supported=assessCommitment({...c,deadline:"2026-12-20"},[evidence],now);
 assert.equal(supported.evidence_sufficient,true);
 assert.equal(supported.confidence_ceiling,0.6);
});
