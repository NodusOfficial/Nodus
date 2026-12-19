import test from "node:test";
import assert from "node:assert/strict";
import { runIndependentOrchestration, verifyAndCoordinate } from "../engine/independent-orchestrator.js";

const now = "2026-12-19T12:00:00.000Z";
function sample() {
  return {
    workspaceId:"synthetic-workspace", objective:"Identify revenue and delivery risks and coordinate the next internal work.",
    leads:[
      {id:"lead-a",company:"Northstar Retail",stage:"proposal",deal_value:18000,currency:"USD",next_follow_up_at:"2026-12-10T10:00:00.000Z",last_contacted_at:"2026-12-01T10:00:00.000Z",next_action:"Confirm revised quantity"},
      {id:"lead-b",company:"Meridian Stores",stage:"qualified",deal_value:9000,currency:"USD",next_follow_up_at:"",last_contacted_at:"",next_action:""}
    ],
    invoices:[{id:"invoice-a",number:"INV-1042",customer_id:"customer-a",amount:12500,currency:"USD",issued_at:"2026-11-01T00:00:00.000Z",due_at:"2026-11-20T00:00:00.000Z"}],
    payments:[{id:"payment-a",invoice_id:"invoice-a",amount:2500,currency:"USD",received_at:"2026-12-01T00:00:00.000Z"}],
    contracts:[{id:"contract-a",renewal_at:"2026-12-30T00:00:00.000Z",notice_deadline_at:"2026-12-10T00:00:00.000Z",annual_value:48000,currency:"USD"}],
    commitments:[{id:"commitment-a",title:"Deliver operating review",due_at:"2026-12-15T00:00:00.000Z",status:"in_progress",value_amount:3000,currency:"USD"}]
  };
}
test("runs four independent specialists in parallel without model inference", async()=>{
 const result=await runIndependentOrchestration({...sample(),now});
 assert.equal(result.status,"completed");assert.equal(result.model_calls,0);
 assert.equal(result.engine_mode,"model_free_deterministic");assert.equal(result.steps.length,4);
 assert.ok(result.steps.every(step=>step.status==="completed"));
 assert.ok(result.steps.every(step=>Number.isFinite(step.execution_ms)&&step.execution_ms>=0));
 assert.ok(result.findings.length>=5);assert.ok(result.assets.length>=2);
 assert.ok(result.supervisor.checks.some(item=>item.includes("source reference")));
 assert.equal(result.execution_boundary.external_actions,false);
});
test("supervisor only retains findings whose source references resolve",async()=>{
 const result=await runIndependentOrchestration({...sample(),now});
 for(const item of result.findings) for(const source of item.source_refs){
  const rows=sample()[source.record_type==="lead"?"leads":source.record_type==="invoice"?"invoices":source.record_type==="payment"?"payments":source.record_type==="contract"?"contracts":"commitments"];
  assert.ok(rows.some(row=>String(row.id)===source.record_id));
 }
 assert.equal(result.supervisor.rejected.length,0);
});
test("returns a clear no-data result without inventing findings",async()=>{
 const result=await runIndependentOrchestration({workspaceId:"empty",objective:"Review",now});
 assert.equal(result.status,"completed");assert.equal(result.findings.length,0);
 assert.equal(result.steps.length,4);assert.ok(result.steps.every(step=>step.status==="completed"));
 assert.ok(result.assets[0].content_markdown.includes("No configured exception"));
});
test("rejects missing objective, workspace and oversized input",async()=>{
 await assert.rejects(()=>runIndependentOrchestration({workspaceId:"x",objective:""}),/objective/);
 await assert.rejects(()=>runIndependentOrchestration({objective:"Review"}),/workspaceId/);
 await assert.rejects(()=>runIndependentOrchestration({workspaceId:"x",objective:"Review",leads:Array(201).fill({id:"x"})}),/limit/);
});
test("opportunity ranking is deterministic across repeated runs",async()=>{
 const input={...sample(),now};
 const a=await runIndependentOrchestration(input),b=await runIndependentOrchestration(input);
 assert.deepEqual(a.findings.map(x=>[x.id,x.priority_score]),b.findings.map(x=>[x.id,x.priority_score]));
});


test("supervisor rejects a finding whose source record does not resolve",()=>{
 const output={findings:[{id:"bad-finding",title:"Unsupported",severity:"high",priority_score:70,source_refs:[{record_type:"lead",record_id:"missing",field:"stage"}],proposed_internal_action:"Review"}]};
 const result=verifyAndCoordinate([output],{lead:new Set(["known-lead"])});
 assert.equal(result.accepted.length,0);
 assert.equal(result.rejected.length,1);
 assert.equal(result.rejected[0].finding_id,"bad-finding");
});

test("supervisor deduplicates repeated findings by stable finding identifier",()=>{
 const item={id:"same-finding",title:"Repeated",severity:"medium",priority_score:40,source_refs:[{record_type:"lead",record_id:"lead-1",field:"stage"}],proposed_internal_action:"Review"};
 const result=verifyAndCoordinate([{findings:[item]},{findings:[{...item,summary:"Duplicate copy"}]}],{lead:new Set(["lead-1"])});
 assert.equal(result.accepted.length,1);
 assert.equal(result.accepted[0].id,"same-finding");
});
