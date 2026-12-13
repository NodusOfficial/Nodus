import test from "node:test";
import assert from "node:assert/strict";
import { orchestrateBusinessIntelligence } from "../engine/orchestrator.js";

const ago = days => new Date(Date.now() - days * 86400000).toISOString();
test("orchestrator runs specialist agents and publishes only evidence-verified findings", async () => {
  const records = {
    clients: [{ id:"c1", name:"Owner", company:"Acme", status:"active", last_contacted_at:ago(25) }],
    projects: [{ id:"p1", name:"Website", status:"active", due_at:ago(3), updated_at:ago(3) }],
    tasks: [{ id:"t1", title:"Send proposal", status:"open", due_at:ago(2), owner_name:"", }],
    opportunities: [{ id:"o1", title:"Retainer", stage:"proposal", value_amount:null, currency:"USD", client_id:null, last_activity_at:ago(16), updated_at:ago(16), next_step:"" }]
  };
  const result = await orchestrateBusinessIntelligence(records);
  assert.equal(result.status, "completed");
  assert.equal(result.agents_total, 11);
  assert.equal(result.agents_completed, 11);
  assert.ok(result.findings_verified >= 4);
  assert.equal(result.findings_rejected, 0, JSON.stringify(result.verification_rejections));
  assert.ok(result.executions.some(x => x.agent_id === "stalled-opportunity-agent"));
  assert.ok(result.executions.some(x => x.agent_id === "project-risk-agent"));
});
test("portfolio agent detects cross-record ownership and blockage patterns", async () => {
  const records = {
    tasks: [
      {id:"t1",status:"blocked",owner_name:"",project_id:"p1"},
      {id:"t2",status:"blocked",owner_name:"",project_id:"p1"},
      {id:"t3",status:"open",owner_name:""},
      {id:"t4",status:"open",owner_name:""}
    ],
    projects: [{id:"p1",status:"active"}],
    opportunities: []
  };
  const result = await orchestrateBusinessIntelligence(records);
  assert.ok(result.findings.some(x => x.category === "capacity_constraint"));
  assert.ok(result.findings.some(x => x.category === "task_ownership_gap"));
});

test("model-backed specialist findings enter the same evidence verification pipeline", async () => {
  const records = { clients:[{id:"c2",name:"A",company:"A",status:"active",last_contacted_at:ago(30)}], opportunities:[], projects:[], tasks:[] };
  const ai = { run: async () => ({ choices:[{ message:{ content: JSON.stringify({ findings:[{
    category:"relationship_change", source_type:"client", source_id:"c2",
    title:"Client engagement has cooled", rationale:"The last recorded contact is 30 days old.",
    next_action:"Review the account and decide whether a check-in is warranted.",
    priority_score:64,
    evidence:[{entity_type:"client",entity_id:"c2",field:"last_contacted_at",value:records.clients[0].last_contacted_at}]
  }] }) } }] }) };
  const result = await orchestrateBusinessIntelligence(records, new Date().toISOString(), ai);
  assert.ok(result.findings.some(x => x.category === "relationship_change"));
  const relationship = result.executions.find(x => x.agent_id === "client-engagement-agent");
  assert.equal(relationship.metrics.reasoning_mode, "model-assisted");
});

test("orchestrator verifies knowledge findings against conversation records",async()=>{
 const interaction={id:"i1",title:"Client call",client_id:"c1",opportunity_id:null,summary:"We agreed that I will send the revised proposal by Friday.",outcome:"",occurred_at:ago(2)};
 const result=await orchestrateBusinessIntelligence({clients:[],projects:[],tasks:[],opportunities:[],interactions:[interaction],documents:[]});
 assert.ok(result.findings.some(x=>x.category==="conversation_outcome_gap"));
 assert.ok(result.executions.some(x=>x.agent_id==="business-knowledge-agent"));
});
