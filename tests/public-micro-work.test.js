import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

function rateLimitDatabase(){
 return {prepare(sql){return{
  sql,bind(){return this;},
  async run(){return{success:true,meta:{changes:1}};},
  async first(){if(sql.includes("SELECT window_started_at"))return{window_started_at:Date.now(),request_count:1};return null;}
 };}};
}

test("legacy public model-dependent work endpoint is retired and never invokes a model",async()=>{
 let calls=0;
 const response=await worker.fetch(new Request("https://vishn.example/api/public/work",{
  method:"POST",headers:{"content-type":"application/json","origin":"https://vishn.example"},
  body:JSON.stringify({task:"analyze",input:"A plan without a named owner."})
 }),{LEADS_DB:rateLimitDatabase(),AI:{run:async()=>{calls++;return{response:"should never run"};}}});
 assert.equal(response.status,410);
 const body=await response.json();
 assert.equal(body.code,"EXTERNAL_MODEL_INFERENCE_RETIRED");
 assert.equal(calls,0);
});

test("independent orchestration demo runs four specialists without a model binding",async()=>{
 const response=await worker.fetch(new Request("https://vishn.example/api/demo/independent-orchestration",{
  method:"POST",headers:{"content-type":"application/json","origin":"https://vishn.example","cf-connecting-ip":"203.0.113.25"},
  body:JSON.stringify({objective:"Review the synthetic wholesale pipeline and identify the highest-priority internal work."})
 }),{LEADS_DB:rateLimitDatabase()});
 assert.equal(response.status,200);
 const body=await response.json();
 assert.equal(body.ok,true);
 assert.equal(body.model_calls,0);
 assert.equal(body.engine_mode,"model_free_deterministic");
 assert.equal(body.completed_agents,4);
 assert.equal(body.steps.length,4);
 assert.equal(body.demo,true);
 assert.match(body.notice,/Synthetic records only/);
 assert.equal(body.execution_boundary.external_actions,false);
 assert.equal(body.execution_boundary.records_mutated,false);
});
