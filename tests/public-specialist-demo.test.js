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
 const db=new LocalD1(sqlite);const env={LEADS_DB:db,NODUS_DB:db,NODUS_TEST_MODE:true,NODUS_MODEL_API_KEY:"test-secret",NODUS_MODEL_NAME:"unit-test-model",AI:{async run(model,request){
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
 const originalFetch=globalThis.fetch;
 globalThis.fetch=async(_url,options)=>{
  const payload=JSON.parse(options.body),system=payload.messages[0].content;
  let output;
  if(system.includes("supervisory planner")){
   output={tasks:[
    {id:"diagnostics",agent_key:"pipeline_diagnostics",depends_on:[],effect:"internal_artifact"},
    {id:"strategy",agent_key:"opportunity_strategy",depends_on:["diagnostics"],effect:"internal_artifact"},
    {id:"continuity",agent_key:"customer_continuity",depends_on:["diagnostics"],effect:"internal_artifact"},
    {id:"revenue",agent_key:"revenue_review",depends_on:["diagnostics"],effect:"internal_artifact"}
   ]};
  }else{
   const key=system.match(/You are the ([a-z_]+) specialist inside NODUS/)?.[1];
   const map={
    pipeline_diagnostics:["pipeline_exception_report",null,"stage"],
    opportunity_strategy:["opportunity_action_brief","demo-opportunity-northstar","stage"],
    customer_continuity:["contact_readiness_brief","demo-opportunity-northstar","activity_type"]
   };
   const [type,leadId,field]=map[key]||[];
   output={summary:"Synthetic evidence reviewed.",findings:[],assets:[{asset_type:type,title:"Synthetic operator deliverable",content_markdown:"Review the supplied source evidence and confirm the next internal step.",lead_id:leadId,source_refs:[{lead_id:"demo-opportunity-northstar",field}]}]};
  }
  return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(output)}}]}),{status:200,headers:{"content-type":"application/json"}});
 };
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
 }finally{globalThis.fetch=originalFetch;sqlite.close()}
});
