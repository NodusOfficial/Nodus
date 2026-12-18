import test from "node:test";
import assert from "node:assert/strict";
import { executeAgentPlan, orchestrateObjective } from "../engine/agent-runtime.js";
import { createOpenAICompatibleAdapter, createWorkersAIAdapter, createNodusModelAdapter } from "../engine/model-adapter.js";

const ok = async () => ({ok:true, evidence:["deterministic-check"]});

test("agent runtime respects dependency order and independently verifies every result", async () => {
 const order=[];
 const agents={
  research:{async run(){order.push("research");return {facts:["source-a"]};},verify:ok},
  analysis:{async run({dependencies}){order.push("analysis");assert.deepEqual(dependencies.research.facts,["source-a"]);return {finding:"supported"};},verify:ok}
 };
 const result=await executeAgentPlan({tenantId:"tenant-a",objective:"Review the account",agents,tasks:[
  {id:"research",agent_key:"research"},
  {id:"analysis",agent_key:"analysis",depends_on:["research"]}
 ]});
 assert.deepEqual(order,["research","analysis"]);
 assert.equal(result.status,"completed");
 assert.equal(result.succeeded,2);
 assert.ok(result.receipts.every(x=>x.verification.ok));
});

test("unverified output fails closed and blocks dependent work", async () => {
 let downstream=0;
 const agents={
  weak:{async run(){return {claim:"unsupported"};},verify:async()=>({ok:false,reason:"Evidence missing"})},
  next:{async run(){downstream++;return {done:true};},verify:ok}
 };
 const result=await executeAgentPlan({tenantId:"tenant-a",objective:"Test failure",agents,maxAttempts:3,tasks:[
  {id:"weak",agent_key:"weak"},
  {id:"next",agent_key:"next",depends_on:["weak"]}
 ]});
 assert.equal(result.status,"failed");
 assert.equal(result.receipts[0].attempts,1);
 assert.equal(result.receipts[0].status,"failed");
 assert.equal(result.receipts[1].status,"blocked");
 assert.equal(downstream,0);
});

test("retryable agent failures are bounded", async () => {
 let calls=0;
 const agents={worker:{async run(){calls++;if(calls<2)throw new Error("transient");return {done:true};},verify:ok}};
 const result=await executeAgentPlan({tenantId:"tenant-a",objective:"Retry",agents,maxAttempts:2,tasks:[{id:"one",agent_key:"worker"}]});
 assert.equal(calls,2);
 assert.equal(result.status,"completed");
 assert.equal(result.receipts[0].attempts,2);
});

test("plans reject unknown agents, cycles and external side effects", async () => {
 const agents={worker:{async run(){return {};},verify:ok}};
 await assert.rejects(()=>executeAgentPlan({tenantId:"t",objective:"x",agents,tasks:[{id:"a",agent_key:"missing"}]}),/Unknown agent/);
 await assert.rejects(()=>executeAgentPlan({tenantId:"t",objective:"x",agents,tasks:[{id:"a",agent_key:"worker",depends_on:["b"]},{id:"b",agent_key:"worker",depends_on:["a"]}]}),/cycle/);
 await assert.rejects(()=>executeAgentPlan({tenantId:"t",objective:"x",agents,tasks:[{id:"a",agent_key:"worker",effect:"external_write"}]}),/external side effects/);
});

test("planner is required and its task graph is executed through the supervisor", async () => {
 const agents={worker:{async run(){return {artifact:"ready"};},verify:ok}};
 const result=await orchestrateObjective({tenantId:"tenant-a",objective:"Create an operating brief",agents,planner:async()=>({tasks:[{id:"brief",agent_key:"worker",effect:"internal_artifact"}]})});
 assert.equal(result.status,"completed");
 assert.equal(result.receipts[0].task_id,"brief");
});

test("OpenAI-compatible adapter is configurable and does not hard-code a model vendor", async () => {
 let request;
 const adapter=createOpenAICompatibleAdapter({
  baseUrl:"https://inference.example/v1",apiKey:"test-secret",model:"custom-model",
  fetchImpl:async(url,options)=>{request={url,options};return {ok:true,status:200,json:async()=>({choices:[{message:{content:'{"ok":true}'}}]})};}
 });
 const result=await adapter.complete({system:"Return JSON",input:{task:"test"}});
 assert.equal(result.ok,true);
 assert.equal(request.url,"https://inference.example/v1/chat/completions");
 assert.equal(JSON.parse(request.options.body).model,"custom-model");
 assert.equal(request.options.headers.authorization,"Bearer test-secret");
});

test("model-backed planner receives the registered agent set and returns a validated graph", async () => {
 let received;
 const adapter={async complete(input){received=input;return {tasks:[{id:"inspect",agent_key:"worker",depends_on:[],input:{scope:"records"},effect:"analysis"}]};}};
 const { createAgentPlanner } = await import("../engine/model-adapter.js");
 const planner=createAgentPlanner({adapter});
 const plan=await planner({tenant_id:"tenant-a",objective:"Inspect records",context:{},agent_registry:["worker"]});
 assert.equal(plan.tasks[0].agent_key,"worker");
 assert.match(received.system,/dependency-aware task graph/);
 assert.deepEqual(received.input.agent_registry,["worker"]);
});

test("Workers AI binding supplies structured inference without a separate provider credential", async () => {
 let received;
 const adapter=createWorkersAIAdapter({
  binding:{async run(model,input){received={model,input};return {choices:[{message:{content:'{"ok":true}'}}]};}},
  model:"deepseek-ai/deepseek-v4.1-flash-1017",
  maxTokens:512
 });
 const result=await adapter.complete({system:"Return JSON",input:{task:"test"}});
 assert.equal(result.ok,true);
 assert.equal(adapter.provider,"cloudflare-workers-ai");
 assert.equal(received.model,"deepseek-ai/deepseek-v4.1-flash-1017");
 assert.equal(received.input.response_format.type,"json_object");
 assert.equal(received.input.max_completion_tokens,512);
 assert.equal(received.input.messages[0].content,"Return JSON");
});

test("NODUS model adapter requires an explicit Workers AI model and binding", async () => {
 const binding={async run(){return {choices:[{message:{content:'{"ok":true}'}}]};}};
 assert.equal(createNodusModelAdapter({}),null);
 assert.equal(createNodusModelAdapter({AI:binding}),null);
 assert.equal(createNodusModelAdapter({NODUS_MODEL_API_KEY:"secret"}),null);
 assert.equal(createNodusModelAdapter({NODUS_MODEL_NAME:"custom-model"}),null);
 const adapter=createNodusModelAdapter({NODUS_WORKERS_AI_MODEL:"deepseek-ai/deepseek-v4.1-flash-1017",AI:binding});
 assert.equal(adapter.provider,"cloudflare-workers-ai");
 assert.equal(adapter.model,"deepseek-ai/deepseek-v4.1-flash-1017");
});

test("agent completion events are persisted incrementally with terminal state and timestamps", async () => {
 const events=[];
 const agents={worker:{async run(){return {artifact:"verified"};},verify:ok}};
 const result=await executeAgentPlan({
  tenantId:"tenant-a",objective:"Persist progress",agents,
  tasks:[{id:"deliver",agent_key:"worker"}],
  onTask:async event=>events.push(event)
 });
 assert.equal(events.length,2);
 assert.deepEqual(events.map(event=>event.status),["running","succeeded"]);
 assert.equal(events[0].task_id,"deliver");
 assert.equal(events[1].task_id,"deliver");
 assert.ok(events[0].started_at);
 assert.equal(events[0].completed_at,null);
 assert.ok(events[1].completed_at);
 assert.equal(result.receipts[0].started_at,events[0].started_at);
 assert.equal(result.receipts[0].completed_at,events[1].completed_at);
});

test("agent runtime restores only independently verified successful checkpoints",async()=>{
 let calls=0;
 const output={artifact:"previously verified"};
 const verification={ok:true,evidence:["persisted-check"],normalized_output:output};
 const agents={worker:{async run(){calls++;return {artifact:"new run"};},verify:ok}};
 const result=await executeAgentPlan({
  tenantId:"tenant-a",objective:"Resume durable work",agents,
  tasks:[{id:"saved",agent_key:"worker"},{id:"new",agent_key:"worker"}],
  initialReceipts:[{task_id:"saved",agent_key:"worker",status:"succeeded",attempts:1,output,verification,started_at:"2026-12-18T10:00:00.000Z",completed_at:"2026-12-18T10:00:01.000Z"}]
 });
 assert.equal(calls,1);
 assert.equal(result.status,"completed");
 assert.equal(result.receipts.find(x=>x.task_id==="saved").output.artifact,"previously verified");
 assert.equal(result.receipts.find(x=>x.task_id==="new").output.artifact,"new run");
});

test("agent runtime does not restore checkpoints without a passing verification receipt",async()=>{
 let calls=0;
 const agents={worker:{async run(){calls++;return {artifact:"fresh"};},verify:ok}};
 const result=await executeAgentPlan({
  tenantId:"tenant-a",objective:"Reject unverified checkpoint",agents,
  tasks:[{id:"saved",agent_key:"worker"}],
  initialReceipts:[{task_id:"saved",agent_key:"worker",status:"succeeded",attempts:1,output:{artifact:"untrusted"},verification:{ok:false}}]
 });
 assert.equal(calls,1);
 assert.equal(result.receipts[0].output.artifact,"fresh");
});

test("downstream agents receive verified normalized output rather than raw model output",async()=>{
 let received;
 const agents={
  first:{async run(){return {raw:"model text",unsafe:"discard me"};},verify:async()=>({ok:true,normalized_output:{approved:"source-grounded"}})},
  second:{async run({dependencies}){received=dependencies.first;return {done:true};},verify:ok}
 };
 const result=await executeAgentPlan({tenantId:"tenant-a",objective:"Pass verified data",agents,tasks:[
  {id:"first",agent_key:"first"},
  {id:"second",agent_key:"second",depends_on:["first"]}
 ]});
 assert.deepEqual(received,{approved:"source-grounded"});
 assert.equal(result.status,"completed");
});
