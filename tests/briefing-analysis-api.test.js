import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

test("legacy model-based briefing endpoint is retired before authentication or inference",async()=>{
 let modelCalls=0,networkCalls=0;
 const original=globalThis.fetch;
 globalThis.fetch=async()=>{networkCalls++;return Response.json({});};
 try{
  for(const headers of [{},{Authorization:"Bearer test-access-token","Content-Type":"application/json"}]){
   const response=await worker.fetch(new Request("https://vishn.example/api/briefings/analyse",{
    method:"POST",headers,body:JSON.stringify({briefing_id:"11111111-1111-4111-8111-111111111111"})
   }),{AI:{run:async()=>{modelCalls++;return{};}}});
   assert.equal(response.status,410);
   const body=await response.json();
   assert.equal(body.code,"EXTERNAL_MODEL_INFERENCE_RETIRED");
  }
  assert.equal(modelCalls,0);
  assert.equal(networkCalls,0);
 }finally{globalThis.fetch=original;}
});
