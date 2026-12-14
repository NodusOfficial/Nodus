import test from "node:test";
import assert from "node:assert/strict";
import { runNodusOperatingCycle, nodusWorkstreamRegistry } from "../engine/specialist-agents.js";

function assetTypeFor(prompt) {
  if(prompt.includes("Diagnose operational"))return "pipeline_exception_report";
  if(prompt.includes("Turn independently verified"))return "opportunity_action_brief";
  if(prompt.includes("Prepare an internal contact-readiness"))return "contact_readiness_brief";
  return "revenue_operations_memo";
}
function fullEvidence() {
  return {
    leads:[{id:"lead-a",name:"Buyer A",company:"Northstar",stage:"proposal",next_action:"Review proposal",deal_value:84000,currency:"USD"}],
    activities:[{lead_id:"lead-a",activity_type:"call",body:"Buyer asked for proposal",created_at:"2026-12-12T10:00:00.000Z"}],
    outcomes:[{lead_id:"lead-a",outcome_type:"won",recorded_value:5000,currency:"USD",occurred_at:"2026-12-13T10:00:00.000Z",verification_status:"operator_recorded"}],
    deterministicReview:{
      summary:{active_opportunities:1},
      proposals:[{lead_id:"lead-a",reason:"overdue_follow_up",title:"Review overdue follow-up"}],
      central_intelligence:{status:"review_ready",business_context:{industry:"Wholesale"}},
      outcome_feedback:{counts:{won:1}}
    }
  };
}

test("NODUS operating cycle activates only evidence-relevant workstreams and returns source-linked work products",async()=>{
 const calls=[];
 const AI={async run(model,request){
  calls.push({model,request});
  const prompt=request.messages[0].content;
  const assetType=assetTypeFor(prompt),revenue=assetType==="revenue_operations_memo",field=revenue?"outcome_type":"next_action";
  return {response:JSON.stringify({
   summary:"Evidence-led internal summary.",
   findings:[{title:"Recorded next step",detail:"The source record contains a next action.",priority:"high",lead_id:"lead-a",source_refs:[{lead_id:"lead-a",field}]}],
   assets:[{asset_type:assetType,title:"Operator work product",content_markdown:"Review the recorded evidence before acting.",lead_id:revenue?null:"lead-a",source_refs:[{lead_id:"lead-a",field}]}]
  })};
 }};
 const input=fullEvidence();
 const result=await runNodusOperatingCycle({AI,workspaceId:"workspace-a",objective:"Improve revenue operations",...input,businessProfile:{company:"Northstar",industry:"Wholesale"},now:"2026-12-14T00:00:00.000Z"});
 assert.equal(calls.length,4);
 assert.equal(nodusWorkstreamRegistry.length,4);
 assert.equal(result.job_status,"completed");
 assert.equal(result.completed_workstreams,4);
 assert.equal(result.assets.length,4);
 assert.ok(result.assets.every(x=>x.provenance.source_refs[0].lead_id==="lead-a"));
 assert.equal(result.assets.find(x=>x.asset_type==="revenue_operations_memo").lead_id,null);
 assert.ok(calls.every(x=>x.request.messages[0].content.includes("Do not write customer-facing messages")));
 assert.ok(result.supervisor.checks.some(x=>x.includes("canonical workspace state")));
});

test("NODUS does not run a fixed bundle when only pipeline diagnostics are justified",async()=>{
 const calls=[];
 const AI={async run(model,request){calls.push(request);return {response:JSON.stringify({summary:"No exceptions.",findings:[],assets:[]})}}};
 const result=await runNodusOperatingCycle({
  AI,workspaceId:"workspace-a",objective:"Check pipeline integrity",
  leads:[{id:"lead-a",name:"Buyer A",stage:"qualified"}],activities:[],outcomes:[],
  deterministicReview:{proposals:[],summary:{}}
 });
 assert.equal(calls.length,1);
 assert.equal(result.workstream_count,1);
 assert.equal(result.steps[0].workstream_key,"pipeline_diagnostics");
 assert.equal(result.skipped_workstreams.length,3);
});

test("supervisor discards cross-tenant and unavailable source-field references",async()=>{
 const AI={async run(){return {response:JSON.stringify({
  summary:"Summary",
  findings:[
   {title:"Cross tenant",detail:"Unsupported",lead_id:"other-tenant-lead",source_refs:[{lead_id:"other-tenant-lead",field:"name"}]},
   {title:"Unavailable field",detail:"Email was not supplied to this workstream.",lead_id:"lead-a",source_refs:[{lead_id:"lead-a",field:"email"}]},
   {title:"Valid source",detail:"The supplied stage is proposal.",lead_id:"lead-a",source_refs:[{lead_id:"lead-a",field:"stage"}]}
  ],
  assets:[
   {asset_type:"pipeline_exception_report",title:"Cross tenant",content_markdown:"No",lead_id:"other-tenant-lead",source_refs:[{lead_id:"other-tenant-lead",field:"name"}]},
   {asset_type:"pipeline_exception_report",title:"Unavailable field",content_markdown:"No",lead_id:"lead-a",source_refs:[{lead_id:"lead-a",field:"email"}]},
   {asset_type:"pipeline_exception_report",title:"Valid",content_markdown:"Review stage.",lead_id:"lead-a",source_refs:[{lead_id:"lead-a",field:"stage"}]}
  ]
 })}}};
 const result=await runNodusOperatingCycle({
  AI,workspaceId:"workspace-a",objective:"Review pipeline",
  leads:[{id:"lead-a",name:"Buyer A",stage:"proposal"}],
  deterministicReview:{proposals:[]}
 });
 assert.equal(result.assets.length,1);
 assert.equal(result.assets[0].title,"Valid");
 assert.equal(result.steps[0].output.findings.length,1);
 assert.equal(result.steps[0].output.findings[0].title,"Valid source");
});

test("no pipeline records produces an explicit insufficient-data result without invoking AI",async()=>{
 let calls=0;
 const result=await runNodusOperatingCycle({AI:{async run(){calls++;}},workspaceId:"workspace-a",objective:"Review",leads:[]});
 assert.equal(calls,0);
 assert.equal(result.job_status,"completed");
 assert.equal(result.readiness,"insufficient_data");
 assert.equal(result.workstream_count,0);
 assert.equal(result.assets.length,0);
});

test("failed workstreams are reported as failures without fabricating deliverables",async()=>{
 const result=await runNodusOperatingCycle({
  AI:{async run(){throw new Error("model unavailable")}},
  workspaceId:"workspace-a",objective:"Review",
  leads:[{id:"lead-a",name:"Buyer A"}],deterministicReview:{proposals:[]}
 });
 assert.equal(result.job_status,"failed");
 assert.equal(result.failed_workstreams,1);
 assert.equal(result.assets.length,0);
});

test("NODUS accepts a structured Workers AI JSON response without reparsing text",async()=>{
 const result=await runNodusOperatingCycle({
  AI:{async run(){return{response:{summary:"Structured response",findings:[],assets:[]}}}},
  workspaceId:"workspace-a",objective:"Review",leads:[{id:"lead-a",name:"Buyer A"}],deterministicReview:{proposals:[]}
 });
 assert.equal(result.job_status,"completed");
 assert.equal(result.completed_workstreams,1);
});

test("portfolio-wide revenue memo cites real opportunities and uses a null lead id",async()=>{
 const AI={async run(model,request){
  const prompt=request.messages[0].content;
  const assets=prompt.includes("Produce an executive revenue-operations memo")?[{
   asset_type:"revenue_operations_memo",title:"Portfolio review",content_markdown:"Compare the recorded outcomes across both supplied opportunities.",
   lead_id:null,source_refs:[{lead_id:"lead-a",field:"company"},{lead_id:"lead-b",field:"company"}]
  }]:[];
  return {response:JSON.stringify({summary:"Portfolio review",findings:[],assets})};
 }};
 const result=await runNodusOperatingCycle({
  AI,workspaceId:"workspace-a",objective:"Review recorded revenue outcomes",
  leads:[{id:"lead-a",company:"A"},{id:"lead-b",company:"B"}],
  outcomes:[
   {lead_id:"lead-a",outcome_type:"won",recorded_value:1000,currency:"USD",occurred_at:"2026-12-01T00:00:00.000Z"},
   {lead_id:"lead-b",outcome_type:"lost",recorded_value:0,currency:"USD",occurred_at:"2026-12-02T00:00:00.000Z"}
  ],
  deterministicReview:{proposals:[]}
 });
 const memo=result.assets.find(asset=>asset.asset_type==="revenue_operations_memo");
 assert.ok(memo);
 assert.equal(memo.lead_id,null);
 assert.deepEqual(memo.provenance.source_refs,[{lead_id:"lead-a",field:"outcome_type"},{lead_id:"lead-b",field:"outcome_type"},{lead_id:"lead-a",field:"recorded_value"},{lead_id:"lead-b",field:"recorded_value"}]);
});
