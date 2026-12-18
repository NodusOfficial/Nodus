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
const request=(body,ip="203.0.113.10")=>new Request("https://nodus.example/api/public/work",{
  method:"POST",
  headers:{"content-type":"application/json","origin":"https://nodus.example","cf-connecting-ip":ip},
  body:JSON.stringify(body)
});

test("anonymous public workbench runs native commitment analysis without any model binding",async()=>{
  const response=await worker.fetch(request({
    task:"commitment_review",
    input:"We promised the revised quotation by tomorrow. Owner: Maya Chen.",
    time_zone:"Asia/Kolkata"
  }),{LEADS_DB:rateLimitDatabase()});
  assert.equal(response.status,200);
  const body=await response.json();
  assert.equal(body.ok,true);
  assert.equal(body.task,"commitment_review");
  assert.equal(body.analysis.commitments.length,1);
  const candidate=body.analysis.commitments[0];
  assert.equal(candidate.kind,"proposal");
  assert.equal(candidate.owner,"Maya Chen");
  assert.ok(candidate.deadline);
  assert.match(candidate.source.snippet,/Owner: Maya Chen/);
  assert.equal(body.execution.engine,"NODUS Native Commitment Intelligence");
  assert.equal(body.execution.external_model_calls,0);
  assert.equal(body.execution.persisted,false);
  assert.equal(body.execution.external_actions,false);
  assert.match(body.result,/1 candidate commitment/);
});

test("ambiguous numeric dates remain unresolved and explicit owners are preserved",async()=>{
  const response=await worker.fetch(request({
    task:"commitment_review",
    input:"Deliver the order by 04/05/2027. Owner: Maya Chen.",
    time_zone:"Asia/Kolkata"
  },"203.0.113.12"),{LEADS_DB:rateLimitDatabase()});
  assert.equal(response.status,200);
  const body=await response.json();
  assert.equal(body.analysis.commitments.length,1);
  assert.equal(body.analysis.commitments[0].deadline,null);
  assert.equal(body.analysis.commitments[0].owner,"Maya Chen");
  assert.ok(body.analysis.commitments[0].missing_fields.includes("deadline"));
});

test("unsupported task types and missing material are rejected before analysis",async()=>{
  const env={LEADS_DB:rateLimitDatabase()};
  for(const [body,ip] of [
    [{task:"summarize",input:"Some material."},"203.0.113.13"],
    [{task:"commitment_review",input:""},"203.0.113.14"]
  ]){
    const response=await worker.fetch(request(body,ip),env);
    assert.equal(response.status,400);
  }
});

test("invalid timezone is rejected instead of silently shifting deadlines",async()=>{
  const response=await worker.fetch(request({
    task:"commitment_review",input:"Send the proposal by tomorrow.",time_zone:"Mars/Olympus"
  },"203.0.113.15"),{LEADS_DB:rateLimitDatabase()});
  assert.equal(response.status,400);
});

test("public analysis fails closed when usage protection is unavailable",async()=>{
  const response=await worker.fetch(request({
    task:"commitment_review",input:"Send the proposal by tomorrow."
  }),{});
  assert.equal(response.status,503);
});
