import test from "node:test";
import assert from "node:assert/strict";
import {createNodusModelAdapter,createOpenAICompatibleAdapter} from "../engine/model-adapter.js";

test("NODUS uses the explicitly configured replaceable inference provider",async()=>{
 let invocation;
 const adapter=createNodusModelAdapter({
  NODUS_MODEL_API_KEY:"test-secret",
  NODUS_MODEL_NAME:"unit-test-model",
  NODUS_MODEL_BASE_URL:"https://provider.example/v1",
  NODUS_MODEL_PROVIDER:"independent-provider"
 });
 assert.equal(adapter.provider,"independent-provider");
 assert.equal(adapter.model,"unit-test-model");
 const configured=createOpenAICompatibleAdapter({
  baseUrl:"https://provider.example/v1",apiKey:"test-secret",model:"unit-test-model",
  fetchImpl:async(url,options)=>{
   invocation={url,options,payload:JSON.parse(options.body)};
   return Response.json({choices:[{message:{content:'{"approved":true,"count":3}'}}]});
  }
 });
 const output=await configured.complete({system:"Return JSON.",input:{task:"analyze"}});
 assert.deepEqual(output,{approved:true,count:3});
 assert.equal(invocation.url,"https://provider.example/v1/chat/completions");
 assert.equal(invocation.payload.model,"unit-test-model");
 assert.equal(JSON.parse(invocation.payload.messages[1].content).task,"analyze");
});

test("NODUS does not silently fall back to a platform-hosted model when provider credentials are absent",()=>{
 assert.equal(createNodusModelAdapter({AI:{run:async()=>({response:'{"ok":true}'})}}),null);
 assert.equal(createNodusModelAdapter({}),null);
});

test("NODUS refuses explicitly configured Meta or Llama providers",()=>{
 assert.equal(createNodusModelAdapter({
  NODUS_MODEL_API_KEY:"test-secret",NODUS_MODEL_NAME:"meta-llama-3.3"
 }),null);
});

test("external provider configuration takes precedence without any platform model binding",()=>{
 const adapter=createNodusModelAdapter({
  NODUS_MODEL_API_KEY:"test-secret",NODUS_MODEL_NAME:"test-model",
  NODUS_MODEL_BASE_URL:"https://provider.example/v1"
 });
 assert.equal(adapter.provider,"openai-compatible");
 assert.equal(adapter.model,"test-model");
});

test("NODUS fails closed when neither an approved model provider nor a key is configured",()=>{
 assert.equal(createNodusModelAdapter({}),null);
});
