import test from "node:test";
import assert from "node:assert/strict";
import {createNodusModelAdapter,createOpenAICompatibleAdapter,createWorkersAIAdapter} from "../engine/model-adapter.js";

test("NODUS uses the explicitly configured replaceable inference provider",async()=>{
 const adapter=createNodusModelAdapter({
  NODUS_MODEL_API_KEY:"test-secret",NODUS_MODEL_NAME:"unit-test-model",
  NODUS_MODEL_BASE_URL:"https://provider.example/v1",NODUS_MODEL_PROVIDER:"independent-provider"
 });
 assert.equal(adapter.provider,"independent-provider");
 assert.equal(adapter.model,"unit-test-model");
 let invocation;
 const configured=createOpenAICompatibleAdapter({
  baseUrl:"https://provider.example/v1",apiKey:"test-secret",model:"unit-test-model",
  fetchImpl:async(url,options)=>{
   invocation={url,options,payload:JSON.parse(options.body)};
   return Response.json({choices:[{message:{content:'{"approved":true,"count":3}'}}]});
  }
 });
 assert.deepEqual(await configured.complete({system:"Return JSON.",input:{task:"analyze"}}),{approved:true,count:3});
 assert.equal(invocation.url,"https://provider.example/v1/chat/completions");
 assert.equal(invocation.payload.model,"unit-test-model");
});

test("NODUS uses Cloudflare inference only when the non-Meta Qwen provider is explicitly selected",async()=>{
 let invocation;
 const adapter=createNodusModelAdapter({
  NODUS_MODEL_PROVIDER:"cloudflare-workers-ai",
  NODUS_MODEL_NAME:"@cf/qwen/qwen3.8-27b",
  AI:{async run(model,options){invocation={model,options};return{response:'{"approved":true}'};}}
 });
 assert.equal(adapter.provider,"cloudflare-workers-ai");
 assert.equal(adapter.model,"@cf/qwen/qwen3.8-27b");
 assert.deepEqual(await adapter.complete({system:"Return JSON",input:{task:"analyze"}}),{approved:true});
 assert.equal(invocation.model,"@cf/qwen/qwen3.8-27b");
 assert.equal(invocation.options.max_tokens,2400);
});

test("NODUS never silently falls back to a platform model",()=>{
 const binding={async run(){return{response:'{"ok":true}'};}};
 assert.equal(createNodusModelAdapter({AI:binding}),null);
 assert.equal(createNodusModelAdapter({NODUS_MODEL_NAME:"@cf/qwen/qwen3.8-27b",AI:binding}),null);
 assert.equal(createNodusModelAdapter({NODUS_MODEL_PROVIDER:"cloudflare-workers-ai",AI:binding}),null);
 assert.equal(createNodusModelAdapter({}),null);
});

test("NODUS rejects Meta/Llama model identifiers for both provider paths",()=>{
 const binding={async run(){return{response:"{}"};}};
 assert.equal(createNodusModelAdapter({
  NODUS_MODEL_API_KEY:"test-secret",NODUS_MODEL_NAME:"meta-llama-3.3"
 }),null);
 assert.equal(createNodusModelAdapter({
  NODUS_MODEL_PROVIDER:"cloudflare-workers-ai",NODUS_MODEL_NAME:"@cf/meta/llama-3.3",AI:binding
 }),null);
 assert.throws(()=>createWorkersAIAdapter({binding,model:"@cf/meta/llama-3.3"}),/non-Meta Qwen/);
});

test("external provider configuration takes precedence over an explicitly configured Workers AI binding",()=>{
 const adapter=createNodusModelAdapter({
  NODUS_MODEL_API_KEY:"test-secret",NODUS_MODEL_NAME:"test-model",
  NODUS_MODEL_BASE_URL:"https://provider.example/v1",
  NODUS_MODEL_PROVIDER:"openai-compatible",
  AI:{run:async()=>({response:"{}"})}
 });
 assert.equal(adapter.provider,"openai-compatible");
 assert.equal(adapter.model,"test-model");
});

test("NODUS fails closed when no explicit inference provider is configured",()=>{
 assert.equal(createNodusModelAdapter({}),null);
});
