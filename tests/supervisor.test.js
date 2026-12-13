import test from "node:test";
import assert from "node:assert/strict";
import { superviseFindings } from "../engine/supervisor.js";
const findings=[
 {fingerprint:"f1",title:"Proposal stalled",rationale:"No activity recorded.",next_action:"Review buyer position.",priority_score:72,evidence:[{entity_type:"opportunity",entity_id:"o1",field:"stage",value:"proposal"}]},
 {fingerprint:"f2",title:"Task overdue",rationale:"Due date passed.",next_action:"Confirm owner.",priority_score:80,evidence:[{entity_type:"task",entity_id:"t1",field:"due_at",value:"2026-12-01"}]}
];
test("supervisor can only rank and retain known findings",async()=>{
 const ai={run:async()=>({response:JSON.stringify({reviews:[
  {fingerprint:"f1",decision:"retain",reason_code:"supported"},
  {fingerprint:"f2",decision:"retain",reason_code:"supported"}
 ],ranking:["f1","f2"]})})};
 const result=await superviseFindings(ai,findings);
 assert.equal(result.mode,"model-supervised");
 assert.deepEqual(result.findings.map(x=>x.fingerprint),["f1","f2"]);
 assert.equal(result.findings[0].supervision.reason_code,"supported");
});
test("supervisor rejects unsupported findings without creating new ones",async()=>{
 const ai={run:async()=>({response:JSON.stringify({reviews:[
  {fingerprint:"f1",decision:"reject",reason_code:"overstated"},
  {fingerprint:"f2",decision:"retain",reason_code:"supported"}
 ],ranking:["f2"]})})};
 const result=await superviseFindings(ai,findings);
 assert.deepEqual(result.findings.map(x=>x.fingerprint),["f2"]);
 assert.equal(result.rejected,1);
 assert.equal(result.findings.length,1);
});
test("malformed supervisory output falls back to a deterministic challenge",async()=>{
 const ai={run:async()=>({response:JSON.stringify({reviews:[],ranking:[]})})};
 const result=await superviseFindings(ai,findings);
 assert.equal(result.mode,"deterministic-challenge-fallback");
 assert.deepEqual(result.findings.map(x=>x.fingerprint),["f2","f1"]);
});

test("deterministic challenge rejects unsupported outcome claims and reviews every candidate",async()=>{
 const candidates=[
  ...findings,
  {fingerprint:"f3",title:"Deal will close",rationale:"This is guaranteed to close next week.",next_action:"Wait for signature.",priority_score:99,evidence:[{entity_type:"opportunity",entity_id:"o2",field:"stage",value:"proposal"}]}
 ];
 const result=await superviseFindings(null,candidates);
 assert.equal(result.mode,"deterministic-challenge");
 assert.equal(result.reviewed,3);
 assert.equal(result.rejected,1);
 assert.deepEqual(result.rejected_findings,[{fingerprint:"f3",reason_code:"unsupported_outcome_claim"}]);
 assert.deepEqual(result.findings.map(x=>x.fingerprint),["f2","f1"]);
});
