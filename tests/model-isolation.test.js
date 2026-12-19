import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

test("legacy model-dependent endpoints are retired even if an AI binding is injected",async()=>{
 let calls=0;
 const env={AI:{run:async()=>{calls++;return{response:"not allowed"};}}};
 const paths=[
  "/api/briefings/analyse",
  "/api/public/work",
  "/api/demo/operating-cycle",
  "/api/demo/specialists",
  "/api/agent",
  "/api/agent/plan",
  "/api/agent/sales",
  "/api/agent/analyse-data",
  "/api/customer/sales/agent/run",
  "/api/customer/sales/agent/operate",
  "/api/customer/sales/agent/orchestrate"
 ];
 for(const path of paths){
  const response=await worker.fetch(new Request("https://vishn.example"+path,{
   method:"POST",headers:{"content-type":"application/json"},
   body:JSON.stringify({objective:"Review supplied records."})
  }),env);
  assert.equal(response.status,410,path);
  const body=await response.json();
  assert.equal(body.code,"EXTERNAL_MODEL_INFERENCE_RETIRED",path);
 }
 assert.equal(calls,0);
});

test("independent orchestration remains available without any model binding",async()=>{
 const response=await worker.fetch(new Request("https://vishn.example/api/health"),{});
 const body=await response.json();
 assert.equal(response.status,200);
 assert.equal(body.capabilities.externalModelCalls,false);
 assert.equal(body.capabilities.localCsvAnalysis,true);
 assert.equal(body.capabilities.independentSpecialistOrchestration,true);
});
