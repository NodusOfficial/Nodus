import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

function rateLimitDatabase(){
  return {
    prepare(sql){
      return {
        bind(){return this;},
        async run(){return{success:true,meta:{changes:1}};},
        async first(){
          if(sql.includes("SELECT window_started_at"))return{window_started_at:Date.now(),request_count:1};
          return null;
        }
      };
    }
  };
}

test("anonymous public work uses the native engine without any model binding",async()=>{
  const response=await worker.fetch(new Request("https://nodus.example/api/public/work",{
    method:"POST",
    headers:{"content-type":"application/json","origin":"https://nodus.example","cf-connecting-ip":"203.0.113.10"},
    body:JSON.stringify({task:"analyze",input:"The launch plan has milestones but no named owners."})
  }),{LEADS_DB:rateLimitDatabase()});
  assert.equal(response.status,200);
  const body=await response.json();
  assert.equal(body.ok,true);
  assert.equal(body.execution.mode,"native_deterministic");
  assert.equal(body.execution.engine,"NODUS Native Deterministic Intelligence");
  assert.equal(body.execution.external_model_used,false);
  assert.equal(body.execution.persisted,false);
  assert.equal(body.execution.external_actions,false);
  assert.match(body.result,/owner/i);
});

test("public work rejects missing material and unsupported task types",async()=>{
  for(const body of [{task:"analyze",input:""},{task:"trade_stocks",input:"some material"}]){
    const response=await worker.fetch(new Request("https://nodus.example/api/public/work",{
      method:"POST",headers:{"content-type":"application/json","origin":"https://nodus.example","cf-connecting-ip":"203.0.113.11"},body:JSON.stringify(body)
    }),{LEADS_DB:rateLimitDatabase()});
    assert.equal(response.status,400);
  }
});

test("public work fails closed when usage protection is unavailable",async()=>{
  const response=await worker.fetch(new Request("https://nodus.example/api/public/work",{
    method:"POST",headers:{"content-type":"application/json","origin":"https://nodus.example"},body:JSON.stringify({task:"summarize",input:"A sufficiently long source report."})
  }),{});
  assert.equal(response.status,503);
});
