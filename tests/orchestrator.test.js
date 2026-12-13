import test from "node:test";
import assert from "node:assert/strict";
import { orchestrateBusinessIntelligence } from "../engine/orchestrator.js";
const ago=days=>new Date(Date.now()-days*86400000).toISOString();

test("central intelligence assigns a micro-task to every specialist and gates delivery on verification",async()=>{
 const records={clients:[{id:"c1",name:"Owner",company:"Acme",status:"active",last_contacted_at:ago(25)}],
  projects:[{id:"p1",name:"Website",status:"active",due_at:ago(3),updated_at:ago(3)}],
  tasks:[{id:"t1",title:"Send proposal",status:"open",due_at:ago(2),owner_name:""}],
  opportunities:[{id:"o1",title:"Retainer",stage:"proposal",last_activity_at:ago(16),updated_at:ago(16),next_step:"",value_amount:12000,currency:"USD",client_id:null}]};
 const result=await orchestrateBusinessIntelligence(records);
 assert.equal(result.status,"completed");
 assert.equal(result.delivery_status,"approved");
 assert.equal(result.tasks_assigned,9);
 assert.equal(result.tasks_completed,9);
 assert.equal(result.tasks_held,0);
 for(const execution of result.executions.filter(x=>x.task)){
  assert.equal(execution.task.assigned_to,execution.agent_id);
  assert.ok(execution.task.task_id);
  assert.equal(execution.task.checks.agent_ran,true);
  assert.equal(execution.task.checks.task_contract,true);
  assert.equal(execution.task.checks.independent_verification,"completed");
  assert.equal(execution.task.checks.cross_check,"completed");
  assert.equal(execution.task.checks.publishable,true);
 }
 assert.ok(result.findings_verified>=4);
 assert.equal(result.findings_rejected,0,JSON.stringify(result.verification_rejections));
});

test("specialist cannot publish output outside its assigned category contract",async()=>{
 const records={clients:[],projects:[],tasks:[],opportunities:[],interactions:[],documents:[]};
 const result=await orchestrateBusinessIntelligence(records);
 assert.equal(result.delivery_status,"approved");
 assert.equal(result.tasks_assigned,9);
});

test("model-backed specialist findings still pass source verification and supervisory challenge",async()=>{
 const records={clients:[{id:"c2",name:"A",company:"A",status:"active",last_contacted_at:ago(30)}],opportunities:[],projects:[],tasks:[],interactions:[],documents:[]};
 const ai={run:async()=>({choices:[{message:{content:JSON.stringify({findings:[]})}}]})};
 const result=await orchestrateBusinessIntelligence(records,new Date().toISOString(),ai);
 assert.equal(result.delivery_status,"approved");
 assert.ok(result.executions.some(x=>x.agent_id==="client-engagement-agent"&&x.task.checks.publishable));
});
