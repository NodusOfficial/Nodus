import test from "node:test";
import assert from "node:assert/strict";
import { runSpecialistTeam, specialistAgentRegistry } from "../engine/specialist-agents.js";

test("specialist team delegates four bounded roles and returns source-linked business assets",async()=>{
 const calls=[];
 const ids=["lead-a","lead-b"];
 const AI={async run(model,request){
  calls.push({model,request});
  const role=request.messages[0].content.match(/Your role: ([^\n]+)/)?.[1]||"";
  const type=role.includes("Diagnose")?"pipeline_exception_report":role.includes("Create specific")?"opportunity_action_brief":role.includes("Prepare internal")?"follow_up_preparation_brief":"revenue_operations_memo";
  return {response:JSON.stringify({
   summary:"Evidence-led summary.",
   findings:[{title:"Missing next step",detail:"The record has no recorded next action.",priority:"high",lead_id:"lead-a",source_refs:[{lead_id:"lead-a",field:"next_action"}]}],
   assets:[{asset_type:type,title:"Operator work product",content_markdown:"Review the recorded next step before acting.",lead_id:"lead-a",source_refs:[{lead_id:"lead-a",field:"next_action"}]}]
  })};
 }};
 const result=await runSpecialistTeam({AI,workspaceId:"workspace-a",objective:"Improve follow-through",leads:[{id:"lead-a",company:"A",next_action:""},{id:"lead-b",company:"B"}],activities:[],outcomes:[],deterministicReview:{summary:{active_leads_reviewed:2},proposals:[]}});
 assert.equal(calls.length,4);
 assert.equal(specialistAgentRegistry.length,4);
 assert.equal(result.job_status,"completed");
 assert.equal(result.completed_agents,4);
 assert.equal(result.assets.length,4);
 assert.ok(result.assets.every(x=>x.provenance.source_refs[0].lead_id==="lead-a"));
 assert.ok(calls.every(x=>x.request.messages[0].content.includes("Do not send messages")));
});

test("specialist supervisor discards unknown tenant records and unreferenced assets",async()=>{
 const AI={async run(){
  return {response:JSON.stringify({summary:"Summary",findings:[
   {title:"Fake",detail:"Invented",lead_id:"other-tenant-lead",source_refs:[{lead_id:"other-tenant-lead",field:"name"}]},
   {title:"Unsupported",detail:"No evidence",lead_id:"lead-a",source_refs:[]},
   {title:"Unknown source field",detail:"Field was not supplied",lead_id:"lead-a",source_refs:[{lead_id:"lead-a",field:"invented_field"}]}
  ],assets:[
   {asset_type:"opportunity_action_brief",title:"Cross-tenant",content_markdown:"Do this",lead_id:"other-tenant-lead",source_refs:[{lead_id:"other-tenant-lead",field:"name"}]},
   {asset_type:"unknown_asset",title:"Unknown",content_markdown:"No",lead_id:"lead-a",source_refs:[{lead_id:"lead-a",field:"name"}]},
   {asset_type:"opportunity_action_brief",title:"Unknown field",content_markdown:"No",lead_id:"lead-a",source_refs:[{lead_id:"lead-a",field:"invented_field"}]}
  ]})};
 }};
 const result=await runSpecialistTeam({AI,workspaceId:"workspace-a",objective:"Review",leads:[{id:"lead-a",name:"A"}]});
 assert.equal(result.assets.length,0);
 assert.equal(result.steps.reduce((n,x)=>n+x.output.findings.length,0),0);
});

test("failed specialists are reported as failures without fabricating deliverables",async()=>{
 const result=await runSpecialistTeam({AI:{async run(){throw new Error("model unavailable")}},workspaceId:"workspace-a",objective:"Review",leads:[]});
 assert.equal(result.job_status,"failed");
 assert.equal(result.failed_agents,4);
 assert.equal(result.assets.length,0);
});


test("structured response objects from Workers AI are accepted",async()=>{
 const AI={async run(){
  return {response:{summary:"Structured output",findings:[],assets:[{asset_type:"opportunity_action_brief",title:"Source-linked brief",content_markdown:"Review the recorded need.",lead_id:"lead-a",source_refs:[{lead_id:"lead-a",field:"need"}]}]}};
 }};
 const result=await runSpecialistTeam({AI,workspaceId:"workspace-a",objective:"Review",leads:[{id:"lead-a",need:"Wholesale supply"}]});
 assert.equal(result.completed_agents,4);
 assert.equal(result.assets.length,1);
});


test("portfolio-wide specialist assets must cite real supplied opportunities",async()=>{
 const AI={async run(model,request){
  const prompt=request.messages[0].content;
  const portfolio=prompt.includes("Produce an executive revenue-operations memo");
  const assets=portfolio?[{asset_type:"revenue_operations_memo",title:"Portfolio review",content_markdown:"Compare the two supplied opportunities.",lead_id:null,source_refs:[{lead_id:"lead-a",field:"company"},{lead_id:"lead-b",field:"company"}]}]:[];
  return {response:JSON.stringify({summary:"Portfolio review",findings:[],assets})};
 }};
 const result=await runSpecialistTeam({AI,workspaceId:"workspace-a",objective:"Review the portfolio",leads:[{id:"lead-a",company:"A"},{id:"lead-b",company:"B"}]});
 assert.equal(result.assets.length,1);
 assert.equal(result.assets[0].lead_id,null);
 assert.deepEqual(result.assets[0].provenance.source_refs,[{lead_id:"lead-a",field:"company"},{lead_id:"lead-b",field:"company"}]);
});

test("specialist source references must exist on the cited lead",async()=>{
 const AI={async run(){return {response:JSON.stringify({summary:"Unsupported source",findings:[{title:"Missing field",detail:"This field was not supplied.",priority:"normal",lead_id:"lead-a",source_refs:[{lead_id:"lead-a",field:"next_action"}]}],assets:[{asset_type:"pipeline_exception_report",title:"Unsupported",content_markdown:"No evidence.",lead_id:"lead-a",source_refs:[{lead_id:"lead-a",field:"next_action"}]}]})}}};
 const result=await runSpecialistTeam({AI,workspaceId:"workspace-a",objective:"Review",leads:[{id:"lead-a",company:"A"}]});
 assert.equal(result.assets.length,0);
 assert.equal(result.steps.reduce((n,x)=>n+x.output.findings.length,0),0);
});

test("lead-specific specialist assets cannot cite a different opportunity",async()=>{
 const AI={async run(){return {response:JSON.stringify({summary:"Mismatched",findings:[],assets:[{asset_type:"opportunity_action_brief",title:"Wrong lead",content_markdown:"No",lead_id:"lead-b",source_refs:[{lead_id:"lead-a",field:"company"}]}]})}}};
 const result=await runSpecialistTeam({AI,workspaceId:"workspace-a",objective:"Review",leads:[{id:"lead-a",company:"A"},{id:"lead-b",company:"B"}]});
 assert.equal(result.assets.length,0);
});
