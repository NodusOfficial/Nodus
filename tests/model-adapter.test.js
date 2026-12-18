import test from "node:test";
import assert from "node:assert/strict";
import {createNodusModelAdapter,createWorkersAIAdapter,createOpenAICompatibleAdapter} from "../engine/model-adapter.js";

test("Workers AI adapter uses the approved non-Meta Qwen model and parses its response field",async()=>{
 let invocation;
 const adapter=createWorkersAIAdapter({
  model:"@cf/qwen/qwen3.8-27b",
  binding:{async run(model,options){invocation={model,options};return{response:'```json\n{"approved":true,"count":3}\n```'};}}
 });
 const output=await adapter.complete({system:"Return JSON.",input:{task:"analyze"},maxTokens:400});
 assert.equal(adapter.provider,"cloudflare-workers-ai");
 assert.equal(adapter.model,"@cf/qwen/qwen3.8-27b");
 assert.deepEqual(output,{approved:true,count:3});
 assert.equal(invocation.model,"@cf/qwen/qwen3.8-27b");
 assert.equal(invocation.options.max_tokens,2400);
 assert.equal(invocation.options.messages[1].content,'{"task":"analyze"}');
});

test("Workers AI adapter rejects Meta or non-Qwen model identifiers",()=>{
 const binding={run:async()=>({response:"{}"})};
 assert.throws(()=>createWorkersAIAdapter({binding,model:"@cf/meta/llama-3.3-70b"}),/non-Meta Qwen/);
 assert.throws(()=>createWorkersAIAdapter({binding,model:"@cf/deepseek/deepseek-r1"}),/non-Meta Qwen/);
});

test("NODUS selects the Qwen Workers AI adapter when no external model key is configured",()=>{
 const adapter=createNodusModelAdapter({AI:{run:async()=>({response:'{"ok":true}'})}});
 assert.equal(adapter.provider,"cloudflare-workers-ai");
 assert.equal(adapter.model,"@cf/qwen/qwen3.8-27b");
});

test("NODUS refuses an explicitly configured Meta or Llama external model",()=>{
 const adapter=createNodusModelAdapter({
  NODUS_MODEL_API_KEY:"test-secret",
  NODUS_MODEL_NAME:"meta-llama-3.3",
  NODUS_MODEL_PROVIDER:"openai-compatible",
  AI:{run:async()=>({response:'{"ok":true}'})}
 });
 assert.equal(adapter,null);
});

test("external non-Meta model configuration takes precedence over Workers AI",()=>{
 const adapter=createNodusModelAdapter({
  NODUS_MODEL_API_KEY:"test-secret",
  NODUS_MODEL_NAME:"test-model",
  NODUS_MODEL_BASE_URL:"https://provider.example/v1",
  AI:{run:async()=>({response:'{"ok":true}'})}
 });
 assert.equal(adapter.provider,"openai-compatible");
 assert.equal(adapter.model,"test-model");
});

test("NODUS fails closed when neither an approved model provider nor a key is configured",()=>{
 assert.equal(createNodusModelAdapter({}),null);
});
