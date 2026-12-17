import test from "node:test";
import assert from "node:assert/strict";
import { runNodusOperatingCycle, nodusWorkstreamRegistry } from "../engine/specialist-agents.js";

function fullEvidence() {
  return {
    leads:[{id:"lead-a",name:"Buyer A",company:"Northstar",stage:"proposal",next_action:"Review proposal",deal_value:84000,currency:"USD"}],
    activities:[{lead_id:"lead-a",activity_type:"customer_call",body:"Buyer asked for revised quantity before confirming.",created_at:"2026-12-12T10:00:00.000Z"}],
    outcomes:[{lead_id:"lead-a",outcome_type:"won",recorded_value:5000,currency:"USD",occurred_at:"2026-12-13T10:00:00.000Z",verification_status:"operator_recorded"}],
    deterministicReview:{
      summary:{active_opportunities:1},
      proposals:[{lead_id:"lead-a",reason:"overdue_follow_up",title:"Review overdue follow-up",priority:"high",verification:{observed:"The follow-up date is overdue.",evidence:"A supplied next_follow_up_at date is in the past.",expected_outcome:"Confirm the next internal owner and follow-up date."}}],
      central_intelligence:{status:"review_ready",business_context:{industry:"Wholesale"}},
      outcome_feedback:{counts:{won:1}}
    }
  };
}

test("NODUS operating cycle is model-free and returns source-linked specialist work products",async()=>{
 let aiCalls=0;
 const input=fullEvidence();
 const result=await runNodusOperatingCycle({AI:{async run(){aiCalls++;throw new Error("must not call a model");}},workspaceId:"workspace-a",objective:"Improve revenue operations",...input,businessProfile:{company:"Northstar",industry:"Wholesale"},now:"2026-12-14T00:00:00.000Z"});
 assert.equal(aiCalls,0);
 assert.equal(nodusWorkstreamRegistry.length,4);
 assert.equal(result.job_status,"completed");
 assert.equal(result.model,"deterministic");
 assert.equal(result.engine_mode,"model_free");
 assert.equal(result.completed_workstreams,4);
 assert.ok(result.assets.length>=4);
 assert.ok(result.assets.every(asset=>asset.provenance.source_refs.length>0));
 assert.ok(result.assets.every(asset=>asset.provenance.source_refs.every(ref=>ref.lead_id==="lead-a")));
 assert.ok(result.steps.every(step=>step.model==="deterministic"));
 assert.ok(result.supervisor.checks.some(item=>item.includes("No external model calls")));
 assert.equal(result.assets.find(asset=>asset.asset_type==="revenue_operations_memo").lead_id,null);
});

test("only pipeline diagnostics run when no verified actions or continuity signals exist",async()=>{
 let aiCalls=0;
 const result=await runNodusOperatingCycle({
  AI:{async run(){aiCalls++;}},workspaceId:"workspace-a",objective:"Check pipeline integrity",
  leads:[{id:"lead-a",name:"Buyer A",stage:"qualified"}],activities:[],outcomes:[],
  deterministicReview:{proposals:[]},now:"2026-12-14T00:00:00.000Z"
 });
 assert.equal(aiCalls,0);
 assert.equal(result.workstream_count,1);
 assert.equal(result.steps[0].workstream_key,"pipeline_diagnostics");
 assert.equal(result.assets.length,2);
 assert.ok(result.assets.every(asset=>["pipeline_exception_report","data_quality_checklist"].includes(asset.asset_type)));
 assert.equal(result.skipped_workstreams.length,3);
});

test("cross-tenant proposal identifiers cannot produce assets or source references",async()=>{
 const result=await runNodusOperatingCycle({
  workspaceId:"workspace-a",objective:"Review pipeline",
  leads:[{id:"lead-a",name:"Buyer A",stage:"proposal"}],
  deterministicReview:{proposals:[{lead_id:"other-tenant-lead",reason:"overdue_follow_up",title:"Unsupported"}]},
  now:"2026-12-14T00:00:00.000Z"
 });
 assert.ok(result.assets.every(asset=>asset.provenance.source_refs.every(ref=>ref.lead_id==="lead-a")));
 assert.ok(!result.assets.some(asset=>asset.lead_id==="other-tenant-lead"));
});

test("no pipeline records returns an explicit insufficient-data result without model calls",async()=>{
 let calls=0;
 const result=await runNodusOperatingCycle({AI:{async run(){calls++;}},workspaceId:"workspace-a",objective:"Review",leads:[]});
 assert.equal(calls,0);
 assert.equal(result.job_status,"completed");
 assert.equal(result.readiness,"insufficient_data");
 assert.equal(result.model,"deterministic");
 assert.equal(result.workstream_count,0);
 assert.equal(result.assets.length,0);
});

test("customer continuity briefs use recorded activity and never generate outreach copy",async()=>{
 const result=await runNodusOperatingCycle({
  workspaceId:"workspace-a",objective:"Review customer continuity",
  leads:[{id:"lead-a",company:"Northstar",stage:"qualified",next_action:"Confirm revised quantity"}],
  activities:[{lead_id:"lead-a",activity_type:"call",body:"Buyer requested a revised quantity.",created_at:"2026-12-12T10:00:00.000Z"}],
  deterministicReview:{proposals:[]},now:"2026-12-14T00:00:00.000Z"
 });
 const brief=result.assets.find(asset=>asset.asset_type==="contact_readiness_brief");
 assert.ok(brief);
 assert.ok(brief.content_markdown.includes("Buyer requested a revised quantity."));
 assert.ok(brief.content_markdown.includes("No customer-facing message was generated."));
});

test("revenue review compiles a deterministic memo from recorded outcomes",async()=>{
 const result=await runNodusOperatingCycle({
  workspaceId:"workspace-a",objective:"Review recorded revenue outcomes",
  leads:[{id:"lead-a",company:"A"},{id:"lead-b",company:"B"}],
  outcomes:[
   {lead_id:"lead-a",outcome_type:"won",recorded_value:1000,currency:"USD",occurred_at:"2026-12-01T00:00:00.000Z",verification_status:"operator_recorded"},
   {lead_id:"lead-b",outcome_type:"lost",recorded_value:0,currency:"USD",occurred_at:"2026-12-02T00:00:00.000Z",verification_status:"operator_recorded"}
  ],
  deterministicReview:{proposals:[]}
 });
 const memo=result.assets.find(asset=>asset.asset_type==="revenue_operations_memo");
 assert.ok(memo);
 assert.equal(memo.lead_id,null);
 assert.ok(memo.provenance.source_refs.some(ref=>ref.lead_id==="lead-a"&&ref.field==="outcome_type"));
 assert.ok(memo.provenance.source_refs.some(ref=>ref.lead_id==="lead-b"&&ref.field==="outcome_type"));
 assert.ok(memo.content_markdown.includes("operator_recorded"));
});
