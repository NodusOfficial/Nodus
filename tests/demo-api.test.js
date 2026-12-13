import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/api/[[path]].js";

function database(requestCount=1){
 return{
  async batch(statements){return statements.map(()=>({success:true}));},
  prepare(sql){
   return{
    bind(){return this;},
    async run(){return{meta:{changes:1}};},
    async first(){if(sql.includes("SELECT request_count"))return{request_count:requestCount};if(sql.includes("SELECT 1 AS ok"))return{ok:1};return null;},
    async all(){return{results:["customer_accounts","customer_entitlements","customer_workspaces","request_rate_limits","nodus_recommendations","nodus_orchestration_runs","nodus_agent_tasks"].map(name=>({name}))};}
   };
  }
 };
}
function context(requestCount=1){
 const request=new Request("https://nodus.example/api/demo/intelligence",{method:"POST",headers:{"content-type":"application/json","origin":"https://nodus.example"},body:"{}"});
 return{request,env:{LEADS_DB:database(requestCount),AI:{run:async()=>({response:JSON.stringify({findings:[]})})},NODUS_ADMIN_TOKEN:"a".repeat(96)},waitUntil(){}};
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

test("health endpoint checks the actual database, required schema and AI binding",async()=>{
 const ctx=context();
 ctx.request=new Request("https://nodus.example/api/health");
 const response=await onRequest(ctx);
 const payload=await response.json();
 assert.equal(response.status,200);
 assert.equal(payload.ok,true);
 assert.equal(payload.database,true);
 assert.equal(payload.schema.ok,true);
 assert.equal(payload.workers_ai,true);
 assert.equal(payload.operator_console,true);
});
test("health endpoint refuses readiness when Workers AI is not bound",async()=>{
 const ctx=context();
 ctx.request=new Request("https://nodus.example/api/health");
 delete ctx.env.AI;
 const response=await onRequest(ctx);
 const payload=await response.json();
 assert.equal(response.status,503);
 assert.equal(payload.ok,false);
 assert.equal(payload.workers_ai,false);
});

test("health endpoint refuses readiness when operator access is not configured",async()=>{
 const ctx=context();
 ctx.request=new Request("https://nodus.example/api/health");
 delete ctx.env.NODUS_ADMIN_TOKEN;
 const response=await onRequest(ctx);
 const payload=await response.json();
 assert.equal(response.status,503);
 assert.equal(payload.ok,false);
 assert.equal(payload.operator_console,false);
});

test("access request intake accepts a valid request and persists it",async()=>{
 const ctx=context();
 ctx.request=new Request("https://nodus.example/api/access-requests",{method:"POST",headers:{"content-type":"application/json","origin":"https://nodus.example"},body:JSON.stringify({name:"Demo Owner",company:"Example Studio",email:"owner@example.com",business_type:"Agency",current_process:"Tracked in spreadsheets.",challenge:"Follow-ups are inconsistent."})});
 const response=await onRequest(ctx);
 const payload=await response.json();
 assert.equal(response.status,201);
 assert.equal(payload.ok,true);
 assert.ok(payload.request_id);
});
test("operator invitation endpoint requires the configured token",async()=>{
 const ctx=context();
 ctx.request=new Request("https://nodus.example/api/admin/invitations",{method:"POST",headers:{"content-type":"application/json","origin":"https://nodus.example","authorization":"Bearer invalid"},body:JSON.stringify({email:"customer@example.com"})});
 const response=await onRequest(ctx);
 assert.equal(response.status,401);
});
test("operator can issue a one-time customer invitation",async()=>{
 const ctx=context();
 ctx.request=new Request("https://nodus.example/api/admin/invitations",{method:"POST",headers:{"content-type":"application/json","origin":"https://nodus.example","authorization":"Bearer "+"a".repeat(96)},body:JSON.stringify({email:"customer@example.com"})});
 let batchSize=0;
 ctx.env.LEADS_DB.batch=async statements=>{batchSize=statements.length;return[];};
 const response=await onRequest(ctx);
 const payload=await response.json();
 assert.equal(response.status,201);
 assert.equal(batchSize,2);
 assert.equal(payload.invitation.email,"customer@example.com");
 assert.ok(payload.invitation.url.includes("/app/?invite="));
});
