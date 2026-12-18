import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

function rateLimitDatabase(){
  return {
    prepare(sql){
      let values=[];
      return {
        sql,
        bind(...args){values=args;return this;},
        async run(){return{success:true,meta:{changes:1}};},
        async first(){
          if(sql.includes("SELECT window_started_at"))return{window_started_at:Date.now(),request_count:1};
          return null;
        }
      };
    }
  };
}

test("anonymous public micro-work uses the configured NODUS model adapter",async()=>{
  const originalFetch=globalThis.fetch;
  let invocation=null;
  globalThis.fetch=async(url,options)=>{
    invocation={url,options,payload:JSON.parse(options.body)};
    return new Response(JSON.stringify({choices:[{message:{content:"Finding: the supplied plan lacks an owner.\n\nNext step: assign one and define a completion test."}}]}),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    const env={
      LEADS_DB:rateLimitDatabase(),
      NODUS_MODEL_API_KEY:"test-secret",
      NODUS_MODEL_NAME:"unit-test-model"
    };
    const response=await worker.fetch(new Request("https://nodus.example/api/public/work",{
      method:"POST",
      headers:{"content-type":"application/json","origin":"https://nodus.example","cf-connecting-ip":"203.0.113.10"},
      body:JSON.stringify({task:"analyze",input:"The launch plan has milestones but no named owners."})
    }),env);
    assert.equal(response.status,200);
    const body=await response.json();
    assert.equal(body.ok,true);
    assert.match(body.result,/lacks an owner/);
    assert.equal(body.execution.persisted,false);
    assert.equal(body.execution.external_actions,false);
    assert.equal(body.execution.model,"unit-test-model");
    assert.equal(invocation.url,"https://api.openai.com/v1/chat/completions");
    assert.equal(invocation.payload.model,"unit-test-model");
    assert.equal(JSON.parse(invocation.payload.messages[1].content).task,"analyze");
  }finally{globalThis.fetch=originalFetch}
});

test("public micro-work rejects missing material and unsupported task types before inference",async()=>{
  const originalFetch=globalThis.fetch;
  let calls=0;
  globalThis.fetch=async()=>{calls++;return new Response("{}",{status:200})};
  try{
    const env={LEADS_DB:rateLimitDatabase()};
    for(const body of [{task:"analyze",input:""},{task:"trade_stocks",input:"some material"}]){
      const response=await worker.fetch(new Request("https://nodus.example/api/public/work",{
        method:"POST",headers:{"content-type":"application/json","origin":"https://nodus.example","cf-connecting-ip":"203.0.113.11"},body:JSON.stringify(body)
      }),env);
      assert.equal(response.status,400);
    }
    assert.equal(calls,0);
  }finally{globalThis.fetch=originalFetch}
});

test("public micro-work fails closed when usage protection is unavailable",async()=>{
  const originalFetch=globalThis.fetch;
  let calls=0;
  globalThis.fetch=async()=>{calls++;return new Response("{}",{status:200})};
  try{
    const response=await worker.fetch(new Request("https://nodus.example/api/public/work",{
      method:"POST",headers:{"content-type":"application/json","origin":"https://nodus.example"},body:JSON.stringify({task:"summarize",input:"A short report."})
    }),{});
    assert.equal(response.status,503);
    assert.equal(calls,0);
  }finally{globalThis.fetch=originalFetch}
});
