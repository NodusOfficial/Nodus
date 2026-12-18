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
function providerMock(material,{invalidFact=false}={}){
  const invocations=[];
  globalThis.fetch=async(url,options)=>{
    const payload=JSON.parse(options.body),system=payload.messages[0].content;
    const input=JSON.parse(payload.messages[1].content);
    invocations.push({url,options,payload,system,input});
    let output;
    if(system.includes("supervisory planner")){
      output={tasks:[
        {id:"analysis",agent_key:"analyst",depends_on:[],effect:"internal_artifact"},
        {id:"critique",agent_key:"critic",depends_on:["analysis"],effect:"internal_artifact"},
        {id:"deliverable",agent_key:"deliverable",depends_on:["analysis","critique"],effect:"internal_artifact"}
      ]};
    }else if(system.includes("NODUS Evidence Analyst")){
      output={
        summary:"The supplied plan records milestones but no named owners.",
        facts:[{statement:"The plan contains milestones.",evidence_quotes:[material]}],
        inferences:["Ownership may be unclear."],assumptions:[],unknowns:["Who owns each milestone?"],
        risks:["Accountability is not explicit in the supplied text."],
        next_steps:["Assign an accountable owner to each milestone."]
      };
    }else if(system.includes("NODUS Quality Reviewer")){
      output={unsupported_claims:[],missing_caveats:["The source does not identify milestone owners."],quality_notes:["Do not claim that milestones are complete."]};
    }else if(system.includes("NODUS Deliverable Specialist")){
      output={
        claims:[
          {id:"summary",statement:"The plan records milestones but does not name their owners.",kind:"inference",evidence_quotes:[]},
          {id:"source",statement:"The source explicitly states that the plan has milestones but no named owners.",kind:"fact",evidence_quotes:[invalidFact?"This quotation is fabricated.":material]},
          {id:"interpretation",statement:"Ownership may be unclear.",kind:"inference",evidence_quotes:[]},
          {id:"unknown",statement:"Who owns each milestone?",kind:"unknown",evidence_quotes:[]},
          {id:"next",statement:"Assign an accountable owner to each milestone and define a completion test.",kind:"recommendation",evidence_quotes:[]},
          {id:"limit",statement:"This report uses only the submitted text; no external records or live systems were checked.",kind:"limitation",evidence_quotes:[]}
        ],
        sections:{summary:["summary"],evidence:["source"],interpretation:["interpretation"],unknowns:["unknown"],next_steps:["next"],limitations:["limit"]}
      };
    }else throw new Error("Unexpected specialist prompt");
    return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(output)}}]}),{status:200,headers:{"content-type":"application/json"}});
  };
  return invocations;
}

test("public micro-work uses Central Intelligence and three verified specialist agents",async()=>{
  const originalFetch=globalThis.fetch;
  const material="The launch plan has milestones but no named owners.";
  const invocations=providerMock(material);
  try{
    const env={
      LEADS_DB:rateLimitDatabase(),
      NODUS_MODEL_API_KEY:"test-secret",
      NODUS_MODEL_NAME:"unit-test-model"
    };
    const response=await worker.fetch(new Request("https://nodus.example/api/public/work",{
      method:"POST",
      headers:{"content-type":"application/json","origin":"https://nodus.example","cf-connecting-ip":"203.0.113.10"},
      body:JSON.stringify({task:"analyze",input:material})
    }),env);
    assert.equal(response.status,200);
    const body=await response.json();
    assert.equal(body.ok,true);
    assert.match(body.result,/Assign an accountable owner/);
    assert.equal(body.execution.persisted,false);
    assert.equal(body.execution.external_actions,false);
    assert.equal(body.execution.agents_completed,3);
    assert.equal(body.execution.task_count,3);
    assert.equal(body.execution.model,"unit-test-model");
    assert.equal(body.agents.length,3);
    assert.ok(body.agents.every(agent=>agent.status==="succeeded"));
    assert.equal(invocations.length,4);
    assert.ok(invocations.every(call=>call.url==="https://api.openai.com/v1/chat/completions"));
    assert.equal(invocations[0].payload.model,"unit-test-model");
    assert.match(invocations[0].system,/supervisory planner/);
    assert.ok(invocations.some(call=>call.system.includes("NODUS Evidence Analyst")));
    assert.ok(invocations.some(call=>call.system.includes("NODUS Quality Reviewer")));
    assert.ok(invocations.some(call=>call.system.includes("NODUS Deliverable Specialist")));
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

test("public micro-work withholds a deliverable whose factual claim cannot be tied to the supplied material",async()=>{
  const originalFetch=globalThis.fetch;
  const material="The launch plan has milestones but no named owners.";
  providerMock(material,{invalidFact:true});
  try{
    const response=await worker.fetch(new Request("https://nodus.example/api/public/work",{
      method:"POST",
      headers:{"content-type":"application/json","origin":"https://nodus.example","cf-connecting-ip":"203.0.113.12"},
      body:JSON.stringify({task:"analyze",input:material})
    }),{
      LEADS_DB:rateLimitDatabase(),
      NODUS_MODEL_API_KEY:"test-secret",
      NODUS_MODEL_NAME:"unit-test-model"
    });
    assert.equal(response.status,502);
    const body=await response.json();
    assert.equal(body.ok,undefined);
    assert.match(body.error,/could not complete and verify/);
  }finally{globalThis.fetch=originalFetch}
});
