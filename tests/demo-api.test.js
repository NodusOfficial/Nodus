import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/api/[[path]].js";

function database(requestCount=1){
 return{
  prepare(sql){
   return{
    bind(){return this;},
    async run(){return{meta:{changes:1}};},
    async first(){return sql.includes("SELECT request_count")?{request_count:requestCount}:null;}
   };
  }
 };
}
function context(requestCount=1){
 const request=new Request("https://nodus.example/api/demo/intelligence",{method:"POST",headers:{"content-type":"application/json","origin":"https://nodus.example"},body:"{}"});
 return{request,env:{LEADS_DB:database(requestCount)},waitUntil(){}};
}
test("public demo POST executes all specialists and returns an approved evidence-checked receipt",async()=>{
 const response=await onRequest(context());
 const payload=await response.json();
 assert.equal(response.status,200,JSON.stringify(payload));
 assert.equal(payload.demo,true);
 assert.equal(payload.orchestration.tasks_assigned,9);
 assert.equal(payload.orchestration.tasks_completed,9);
 assert.equal(payload.orchestration.tasks_held,0);
 assert.equal(payload.orchestration.delivery_status,"approved");
 assert.equal(payload.orchestration.agents_total,11);
 assert.ok(payload.orchestration.findings_verified>0);
 assert.ok(payload.orchestration.executions.some(x=>x.agent_id==="evidence-verification"));
 assert.ok(payload.orchestration.executions.some(x=>x.agent_id==="central-supervisory-intelligence"));
 for(const task of payload.orchestration.executions.filter(x=>x.task)){
  assert.equal(task.task.checks.agent_ran,true);
  assert.equal(task.task.checks.task_contract,true);
  assert.equal(task.task.checks.independent_verification,"completed");
  assert.equal(task.task.checks.cross_check,"completed");
  assert.equal(task.task.checks.publishable,true);
 }
});
test("public demo rate limit returns a clear 429 response",async()=>{
 const response=await onRequest(context(13));
 const payload=await response.json();
 assert.equal(response.status,429);
 assert.match(payload.error,/limit reached/i);
});
