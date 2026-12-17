import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import worker from "../_worker.js";
import { runScheduledSalesAgent } from "../workers/sales-agent.js";

class Statement {
  constructor(db,sql){this.db=db;this.sql=sql;this.values=[]}
  bind(...values){this.values=values;return this}
  async first(){return this.db.prepare(this.sql).get(...this.values)??null}
  async all(){return {results:this.db.prepare(this.sql).all(...this.values)}}
  async run(){const r=this.db.prepare(this.sql).run(...this.values);return {meta:{changes:Number(r.changes)}}}
}
class D1 {
  constructor(db){this.db=db}
  prepare(sql){return new Statement(this.db,sql)}
  async batch(items){this.db.exec("BEGIN");try{const out=[];for(const item of items)out.push(await item.run());this.db.exec("COMMIT");return out}catch(error){this.db.exec("ROLLBACK");throw error}}
}
async function setup(){
  const sqlite=new DatabaseSync(":memory:");sqlite.exec("PRAGMA foreign_keys=ON");
  const files=(await readdir(new URL("../schema/",import.meta.url))).filter(x=>/^\d+_.+\.sql$/.test(x)).sort();
  for(const file of files)sqlite.exec(await readFile(new URL("../schema/"+file,import.meta.url),"utf8"));
  let aiCalls=0;
  const env={LEADS_DB:new D1(sqlite),NODUS_TEST_MODE:true,get aiCalls(){return aiCalls;},AI:{async run(model,input){
    aiCalls++;
    assert.match(input.messages[0].content,/Never invent customer names, contracts, dates, values/);
    return {response:JSON.stringify({problem_summary:"The user reports missed renewals.",objective:"Establish a renewal register.",scope:["Create a source-backed renewal register"],missing_information:["Customer identities","Authoritative contract end dates"],initial_operations:["Collect contract records","Validate renewal dates"]})};
  }}};
  return {sqlite,env,get aiCalls(){return aiCalls}};
}
function request(ip,body,origin="https://nodus.test"){
  return new Request("https://nodus.test/api/guest/renewal",{method:"POST",headers:{"CF-Connecting-IP":ip,"Content-Type":"application/json","Origin":origin},body:JSON.stringify(body)});
}

test("guest renewal request creates a short-lived typed asset without inventing business facts",async()=>{
  const {sqlite,env}=await setup();
  try{
    const response=await worker.fetch(request("198.51.100.21",{objective:"We run a software consultancy. We keep losing track of customer renewals."}),env);
    const data=await response.json();
    assert.equal(response.status,201,JSON.stringify(data));
    assert.equal(data.ok,true);
    assert.ok(data.session_token);
    assert.equal(data.asset.type,"customer_renewal_management");
    assert.equal(data.asset.state.customerId,null);
    assert.equal(data.asset.state.contractId,null);
    assert.equal(data.asset.state.renewalDate,null);
    assert.equal(data.asset.state.contractValue,null);
    assert.equal(data.asset.verificationStatus,"unverified");
    assert.equal(data.asset.version,1);
    assert.equal(data.asset.evidenceIds.length,0);
    assert.equal(data.asset.relationships.customer_ids.length,0);
    assert.equal(data.asset.operations.length,2);
    assert.ok(data.asset.operations.every(x=>x.status==="needs_evidence"&&x.approval_required===true));
    assert.equal(data.asset.interpretation.mode,"model_free_deterministic");
    assert.equal(env.aiCalls,0);
    const session=sqlite.prepare("SELECT token_hash,expires_at FROM guest_intelligence_sessions").get();
    const asset=sqlite.prepare("SELECT asset_type,customer_id,contract_id,renewal_date,contract_value,verification_status,version FROM guest_operational_assets").get();
    assert.notEqual(session.token_hash,data.session_token);
    assert.ok(Date.parse(session.expires_at)>Date.now());
    assert.equal(asset.asset_type,"customer_renewal_management");
    assert.equal(asset.customer_id,null);
    assert.equal(asset.contract_id,null);
    assert.equal(asset.renewal_date,null);
    assert.equal(asset.contract_value,null);
    assert.equal(asset.verification_status,"unverified");
    assert.equal(asset.version,1);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM customer_workspaces").get().n,0);
    assert.equal(env.AI?1:0,1);
  }finally{sqlite.close()}
});

test("guest endpoint rejects cross-origin requests and malformed objectives",async()=>{
  const {sqlite,env}=await setup();
  try{
    const cross=await worker.fetch(request("198.51.100.22",{objective:"Track our customer renewals."},"https://attacker.invalid"),env);
    assert.equal(cross.status,403);
    const short=await worker.fetch(request("198.51.100.22",{objective:"renew"}),env);
    assert.equal(short.status,400);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM guest_intelligence_sessions").get().n,0);
  }finally{sqlite.close()}
});

test("guest endpoint enforces a five-request hourly network limit and fails closed without D1",async()=>{
  const {sqlite,env}=await setup();
  try{
    for(let i=0;i<5;i++){
      const response=await worker.fetch(request("198.51.100.23",{objective:"Review renewal follow-through for our consultancy."}),env);
      assert.equal(response.status,201);
    }
    const limited=await worker.fetch(request("198.51.100.23",{objective:"Review renewal follow-through for our consultancy."}),env);
    assert.equal(limited.status,429);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM guest_intelligence_sessions").get().n,5);
  }finally{sqlite.close()}
  const noDb=await worker.fetch(request("198.51.100.24",{objective:"Review renewal follow-through for our consultancy."}),{});
  assert.equal(noDb.status,503);
});

test("guest assets expire and are isolated from authenticated customer workspaces",async()=>{
  const {sqlite,env}=await setup();
  try{
    const response=await worker.fetch(request("198.51.100.25",{objective:"Review customer contract renewals."}),env);
    assert.equal(response.status,201);
    sqlite.prepare("UPDATE guest_intelligence_sessions SET expires_at='2000-01-01T00:00:00.000Z'").run();
    sqlite.prepare("UPDATE guest_operational_assets SET expires_at='2000-01-01T00:00:00.000Z'").run();
    const next=await worker.fetch(request("198.51.100.26",{objective:"Review customer contract renewals."}),env);
    assert.equal(next.status,201);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM guest_intelligence_sessions").get().n,1);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM guest_operational_assets").get().n,1);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM customer_accounts").get().n,0);
  }finally{sqlite.close()}
});

test("scheduled Worker purges expired guest sessions and assets",async()=>{
  const {sqlite,env}=await setup();
  try{
    const response=await worker.fetch(request("198.51.100.27",{objective:"Review customer contract renewals."}),env);
    assert.equal(response.status,201);
    sqlite.prepare("UPDATE guest_intelligence_sessions SET expires_at='2000-01-01T00:00:00.000Z'").run();
    sqlite.prepare("UPDATE guest_operational_assets SET expires_at='2000-01-01T00:00:00.000Z'").run();
    await runScheduledSalesAgent(env,new Date("2026-12-17T12:00:00.000Z"));
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM guest_intelligence_sessions").get().n,0);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM guest_operational_assets").get().n,0);
  }finally{sqlite.close()}
});
