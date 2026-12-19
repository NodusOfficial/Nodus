import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { handleCommercialAssurance } from "../engine/commercial-assurance-api.js";

class Statement {
 constructor(db,sql){this.db=db;this.sql=sql;this.values=[]}
 bind(...values){this.values=values;return this}
 async first(){return this.db.prepare(this.sql).get(...this.values)??null}
 async all(){return{results:this.db.prepare(this.sql).all(...this.values)}}
 async run(){const result=this.db.prepare(this.sql).run(...this.values);return{meta:{changes:Number(result.changes)}}}
}
class D1 {
 constructor(db){this.db=db}
 prepare(sql){return new Statement(this.db,sql)}
 async batch(items){this.db.exec("BEGIN");try{const out=[];for(const item of items)out.push(await item.run());this.db.exec("COMMIT");return out}catch(error){this.db.exec("ROLLBACK");throw error}}
}

test("commercial assurance runs without a model and persists calculations with source provenance",async()=>{
 const sqlite=new DatabaseSync(":memory:");sqlite.exec("PRAGMA foreign_keys=ON");
 const files=(await readdir(new URL("../schema/",import.meta.url))).filter(name=>/^\d+_.+\.sql$/.test(name)).sort();
 for(const file of files)sqlite.exec(await readFile(new URL("../schema/"+file,import.meta.url),"utf8"));
 const env={LEADS_DB:new D1(sqlite),NODUS_GUEST_AI_ENABLED:"true",NODUS_TEST_MODE:true,AI:{async run(){throw new Error("Commercial assurance must never call a model.");}}};
 const payload={
  now:"2026-12-19T12:00:00.000Z",
  invoices:[{id:"inv-1",number:"A-100",customer_id:"c-1",amount:1200,currency:"USD",issued_at:"2026-10-01T00:00:00Z",due_at:"2026-11-01T00:00:00Z",status:"sent"}],
  payments:[{id:"pay-1",invoice_id:"inv-1",amount:200,currency:"USD",received_at:"2026-11-05T00:00:00Z"}],
  contracts:[{id:"contract-1",customer_id:"c-1",renewal_at:"2027-01-10T00:00:00Z",notice_deadline_at:"2026-12-01T00:00:00Z",annual_value:24000,currency:"USD",status:"active"}],
  commitments:[{id:"commit-1",title:"Deliver client report",due_at:"2026-12-01T00:00:00Z",status:"active",value_amount:4000,currency:"INR"}]
 };
 const request=new Request("https://nodus.test/api/commercial-assurance",{method:"POST",headers:{"Content-Type":"application/json","Origin":"https://nodus.test","CF-Connecting-IP":"198.51.100.91"},body:JSON.stringify(payload)});
 try{
  const response=await handleCommercialAssurance(request,env);
  const data=await response.json();
  assert.equal(response.status,201,JSON.stringify(data));
  assert.equal(data.commercial_assurance.assessment_status,"exceptions_found");
  assert.equal(data.commercial_assurance.summary.overdue_invoice_count,1);
  assert.equal(data.commercial_assurance.summary.financial_exposure_by_currency.overdue_receivables_by_currency.USD,1000);
  assert.equal(data.commercial_assurance.summary.renewal_exposure_count,1);
  assert.equal(data.commercial_assurance.summary.overdue_commitment_count,1);
  assert.equal(data.asset.interpretation.mode,"deterministic_commercial_assurance");
  assert.equal(data.asset.interpretation.operational_state.evaluation.model_inference_used,false);
  assert.equal(data.asset.interpretation.operational_state.external_actions_executed,false);
  assert.equal(data.asset.evidence[0].sourceType,"user_supplied_structured_records");
  assert.equal(data.asset.evidence[0].status,"reported_unverified");
  assert.equal(data.asset.interpretation.worker_trace.length,6);
  assert.equal(data.commercial_assurance.raw_source_records_retained,false);
  const stored=sqlite.prepare("SELECT interpretation_json,evidence_json FROM guest_operational_assets WHERE id=?").get(data.asset.id);
  const interpretation=JSON.parse(stored.interpretation_json);
  assert.equal(interpretation.commercial_assurance.summary.overdue_invoice_count,1);
  assert.equal(JSON.parse(stored.evidence_json)[0].status,"reported_unverified");
  assert.doesNotMatch(JSON.stringify(JSON.parse(stored.evidence_json)),/A-100|pay-1/);
 }finally{sqlite.close()}
});
