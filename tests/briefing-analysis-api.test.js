import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

test("legacy model-backed briefing interpretation is retired without calling an external model",async()=>{
 let modelCalls=0;
 const response=await worker.fetch(new Request("https://nodus-official.pages.dev/api/briefings/analyse",{
  method:"POST",
  headers:{"Content-Type":"application/json","Authorization":"Bearer test-access-token"},
  body:JSON.stringify({briefing_id:"11111111-1111-4111-8111-111111111111"})
 }),{AI:{run:async()=>{modelCalls++;throw new Error("must not run");}}});
 const body=await response.json();
 assert.equal(response.status,410);
 assert.match(body.error,/retired/i);
 assert.equal(modelCalls,0);
});

test("legacy briefing route does not perform Supabase reads or writes",async()=>{
 const originalFetch=globalThis.fetch;let calls=0;
 globalThis.fetch=async()=>{calls++;throw new Error("unexpected upstream request");};
 try{
  const response=await worker.fetch(new Request("https://nodus-official.pages.dev/api/briefings/analyse",{
   method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({briefing_id:"11111111-1111-4111-8111-111111111111"})
  }),{});
  assert.equal(response.status,410);
  assert.equal(calls,0);
 }finally{globalThis.fetch=originalFetch;}
});
