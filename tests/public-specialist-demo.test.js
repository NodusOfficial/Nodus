import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import worker from "../_worker.js";

class LocalStatement{
 constructor(database,sql){this.database=database;this.sql=sql;this.values=[]}
 bind(...values){this.values=values;return this}
 async first(){return this.database.prepare(this.sql).get(...this.values)??null}
 async all(){return {results:this.database.prepare(this.sql).all(...this.values)}}
 async run(){const result=this.database.prepare(this.sql).run(...this.values);return {meta:{changes:Number(result.changes),last_row_id:Number(result.lastInsertRowid||0)}}}
}
class LocalD1{
 constructor(database){this.database=database}
 prepare(sql){return new LocalStatement(this.database,sql)}
 async batch(statements){this.database.exec("BEGIN");try{const out=[];for(const statement of statements)out.push(await statement.run());this.database.exec("COMMIT");return out}catch(error){this.database.exec("ROLLBACK");throw error}}
}
async function environment(){
 const sqlite=new DatabaseSync(":memory:");sqlite.exec("PRAGMA foreign_keys=ON");
 const files=(await readdir(new URL("../schema/",import.meta.url))).filter(name=>/^\d+_.+\.sql$/.test(name)).sort();
 for(const file of files)sqlite.exec(await readFile(new URL("../schema/"+file,import.meta.url),"utf8"));
 const db=new LocalD1(sqlite);const env={LEADS_DB:db,NODUS_DB:db,NODUS_TEST_MODE:true,AI:{async run(model,request){
  const workstream=request.messages[0].content.match(/Your workstream: ([^\n]+)/)?.[1]||"";
  const input=JSON.parse(request.messages[1].content);
  const type=workstream.includes("Diagnose operational")?"pipeline_exception_report":workstream.includes("Turn independently verified")?"opportunity_action_brief":workstream.includes("Prepare an internal contact-readiness")?"contact_readiness_brief":"revenue_operations_memo";
  const revenue=type==="revenue_operations_memo";
  const leadId=revenue?"demo-opportunity-harbor":"demo-opportunity-northstar";
  const field=revenue?"outcome_type":"need";
  const assetLeadId=revenue?null:leadId;
  return {response:JSON.stringify({summary:"Synthetic evidence reviewed.",findings:[{title:"Review next step",detail:"Confirm the recorded action.",priority:"high",lead_id:leadId,source_refs:[{lead_id:leadId,field}]}],assets:[{asset_type:type,title:"Synthetic operator deliverable",content_markdown:"Review the recorded evidence and confirm the next internal step.",lead_id:assetLeadId,source_refs:[{lead_id:leadId,field}]}]})};
 }}};
 return {sqlite,env};
}
async function call(env,ip){
 const response=await worker.fetch(new Request("https://nodus.test/api/demo/operating-cycle",{method:"POST",headers:{"CF-Connecting-IP":ip,"Content-Type":"application/json"},body:"{}"}),env);
 let data={};try{data=await response.json()}catch{}
 return {response,data};
}

test("public live demo selects evidence-relevant NODUS workstreams on synthetic data and enforces shared rate limits",async()=>{
 const {sqlite,env}=await environment();
 try{
  const first=await call(env,"198.51.100.11");
  assert.equal(first.response.status,200,JSON.stringify(first.data));
  assert.equal(first.data.demo,true);
  assert.equal(first.data.completed_workstreams,4);
  assert.equal(first.data.workstream_count,4);
  assert.equal(first.data.assets.length,4);
  assert.equal(first.data.skipped_workstreams.length,0);
  assert.ok(first.data.assets.every(asset=>asset.provenance.source_refs.length>0));
  const revenueMemo=first.data.assets.find(asset=>asset.agent_key==="revenue_review"&&asset.asset_type==="revenue_operations_memo");
  assert.ok(revenueMemo);
  assert.equal(revenueMemo.lead_id,null);
  assert.ok(revenueMemo.provenance.source_refs.some(ref=>ref.lead_id==="demo-opportunity-harbor"&&ref.field==="outcome_type"));
  assert.equal(first.data.supervisor.human_review_required,true);
  assert.ok(first.data.notice.includes("Synthetic example data only"));
  const replay=await call(env,"198.51.100.11");
  assert.equal(replay.response.status,429);
  const buckets=sqlite.prepare("SELECT COUNT(*) AS n, SUM(request_count) AS total FROM request_rate_limits").get();
  assert.equal(buckets.n,2);
  assert.equal(buckets.total,3);
 }finally{sqlite.close()}
});

test("visitor reality preview returns only source-quoted provisional assets and stores no business records",async()=>{
 const {sqlite,env}=await environment();
 const description="We run a software agency. Our team delivers projects for B2B clients. One customer, Acme, expects a migration by 30 January. Monthly retainers are our main revenue model.";
 env.AI.run=async(model,request)=>({response:JSON.stringify({
  business_summary:"A software agency delivering B2B projects with a stated migration deadline and retainer model.",
  reality_facts:[{entity_type:"customer",name:"Acme",relationship:"expects a migration",source_quote:"One customer, Acme, expects a migration by 30 January."}],
  commitment_map:[{title:"Migration delivery",customer:"Acme",owner:"Jordan",deadline:"30 January",source_quote:"One customer, Acme, expects a migration by 30 January."}],
  revenue_map:[{title:"Monthly retainers",amount:"$100,000",currency:"USD",stage:"recurring",source_quote:"Monthly retainers are our main revenue model."}],
  risk_register:[{risk:"Migration delivery has no named owner",impact:"Ownership is not specified in the supplied description.",source_quote:"One customer, Acme, expects a migration by 30 January."}],
  execution_queue:[{action:"Confirm the migration owner",reason:"The supplied description names a deadline but no owner.",source_quote:"One customer, Acme, expects a migration by 30 January."}],
  missing_information:["No owner was supplied."]
 })});
 try{
  const response=await worker.fetch(new Request("https://nodus.test/api/reality/preview",{method:"POST",headers:{"CF-Connecting-IP":"198.51.100.44","Content-Type":"application/json"},body:JSON.stringify({description})}),env);
  const data=await response.json();
  assert.equal(response.status,200,JSON.stringify(data));
  assert.equal(data.provisional,true);
  assert.equal(data.persistence,"not_saved");
  assert.equal(data.assets.commitment_map.length,1);
  assert.equal(data.assets.commitment_map[0].customer,"Acme");
  assert.equal(data.assets.commitment_map[0].owner,null);
  assert.equal(data.assets.commitment_map[0].deadline,"30 January");
  assert.equal(data.assets.revenue_map[0].amount,null);
  assert.equal(data.assets.revenue_map[0].currency,null);
  assert.equal(data.assets.risk_register.length,1);
  assert.equal(data.assets.execution_queue.length,1);
  assert.equal(data.evidence_status.contradictory_sources,"not_checked");
  assert.equal(data.assets.commitment_map[0].confidence,null);
  assert.equal(data.assets.commitment_map[0].confidence_status,"not_calibrated");
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM leads").get().n,0);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM agent_runs").get().n,0);
 }finally{sqlite.close()}
});

test("visitor reality preview rejects undersized and oversized descriptions before calling the model",async()=>{
 const {sqlite,env}=await environment();let calls=0;env.AI.run=async()=>{calls++;return {response:"{}"}};
 try{
  for(const description of ["too short","x".repeat(3001)]){
   const response=await worker.fetch(new Request("https://nodus.test/api/reality/preview",{method:"POST",headers:{"CF-Connecting-IP":"198.51.100.45","Content-Type":"application/json"},body:JSON.stringify({description})}),env);
   assert.equal(response.status,400);
  }
  assert.equal(calls,0);
 }finally{sqlite.close()}
});
