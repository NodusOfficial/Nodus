import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import worker from "../_worker.js";

class Statement {
  constructor(db, sql) { this.db=db; this.sql=sql; this.values=[]; }
  bind(...values) { this.values=values; return this; }
  async first() { return this.db.prepare(this.sql).get(...this.values) ?? null; }
  async all() { return { results:this.db.prepare(this.sql).all(...this.values) }; }
  async run() { const r=this.db.prepare(this.sql).run(...this.values); return { meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid||0)} }; }
}
class D1 {
  constructor(db) { this.db=db; }
  prepare(sql) { return new Statement(this.db,sql); }
}
async function setup() {
  const sqlite=new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys=ON");
  const files=(await readdir(new URL("../schema/",import.meta.url))).filter(x=>/^\d+_.+\.sql$/.test(x)).sort();
  for(const file of files) sqlite.exec(await readFile(new URL("../schema/"+file,import.meta.url),"utf8"));
  const env={LEADS_DB:new D1(sqlite),NODUS_TEST_MODE:true,AI:{async run(){
    return {response:JSON.stringify({
      title:"Renewal continuity brief",
      situation_summary:"Renewal ownership and tracking need review.",
      confirmed_inputs:[
        {quote:"We missed two renewals",meaning:"Two renewals were missed."},
        {quote:"the company is growing fast",meaning:"Unsupported statement."}
      ],
      assumptions:["Renewal tracking may be fragmented."],
      unknowns:["Which accounts are affected?"],
      first_actions:["List renewal dates and accountable owners."],
      evidence_needed:["Current contract register."],
      asset_blueprint:{
        title:"Renewal continuity register",
        purpose:"Track renewal obligations and evidence.",
        records:["Customer","Contract end date","Owner"],
        maintenance:["Review dates weekly."],
        verification:["Compare dates with signed contracts."]
      }
    })};
  }}};
  return {sqlite,env};
}
async function call(env,ip,situation="We missed two renewals this quarter and the team does not have a shared record of renewal owners.") {
  const response=await worker.fetch(new Request("https://sovreth.test/api/public/brief",{
    method:"POST",
    headers:{"CF-Connecting-IP":ip,"Content-Type":"application/json","Origin":"https://sovreth.test"},
    body:JSON.stringify({situation})
  }),env);
  let data={};try{data=await response.json()}catch{}
  return {response,data};
}

test("public first look creates an ephemeral brief and retains only exact quoted input facts",async()=>{
  const {sqlite,env}=await setup();
  try{
    const {response,data}=await call(env,"198.51.100.21");
    assert.equal(response.status,200,JSON.stringify(data));
    assert.equal(data.status,"draft");
    assert.equal(data.persistence,"not-saved");
    assert.equal(data.confirmed_inputs.length,1);
    assert.equal(data.confirmed_inputs[0].quote,"We missed two renewals");
    assert.equal(data.verification.quoted_facts,1);
    assert.equal(data.verification.external_records_checked,false);
    assert.equal(data.asset_blueprint.title,"Renewal continuity register");
    assert.match(data.notice,/No company records were accessed/);
    const tables=sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(x=>x.name);
    assert.ok(!tables.some(x=>/public_brief|first_look_asset/i.test(x)));
  }finally{sqlite.close()}
});

test("public first look enforces per-network and shared daily limits",async()=>{
  const {sqlite,env}=await setup();
  try{
    const first=await call(env,"198.51.100.22");
    assert.equal(first.response.status,200);
    const second=await call(env,"198.51.100.22");
    assert.equal(second.response.status,200);
    const third=await call(env,"198.51.100.22");
    assert.equal(third.response.status,200);
    const fourth=await call(env,"198.51.100.22");
    assert.equal(fourth.response.status,429);
  }finally{sqlite.close()}
});

test("public first look rejects undersized input without calling the model",async()=>{
  const {sqlite,env}=await setup();
  let calls=0;
  env.AI.run=async()=>{calls++;return {response:"{}"}};
  try{
    const {response,data}=await call(env,"198.51.100.23","Too short.");
    assert.equal(response.status,400);
    assert.match(data.error,/40–1,600 characters/);
    assert.equal(calls,0);
  }finally{sqlite.close()}
});
