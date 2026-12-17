import test from "node:test";
import assert from "node:assert/strict";
import { analyzeBusinessReality, runModelUnoCycle } from "../engine/model-uno.js";
const now=new Date("2026-12-17T12:00:00.000Z");
test("UNO extracts an explicit overdue commitment with source evidence",()=>{
 const r=analyzeBusinessReality("We promised the revised quotation by 2026-12-15. Owner: Maya Chen.",{now});
 assert.equal(r.engine,"NODUS Model UNO");assert.equal(r.external_models_used,false);
 assert.equal(r.commitments.length,1);assert.equal(r.commitments[0].due_date,"2026-12-15");
 assert.equal(r.commitments[0].owner,"Maya Chen");assert.equal(r.commitments[0].risk.level,"overdue");
 assert.match(r.commitments[0].source.snippet,/revised quotation/);
});
test("UNO refuses to invent missing owner and deadline",()=>{
 const r=analyzeBusinessReality("The team must follow up with the retailer.");
 assert.equal(r.commitments.length,1);assert.equal(r.commitments[0].owner,null);
 assert.deepEqual(r.commitments[0].missing_fields,["owner","deadline"]);
 assert.equal(r.commitments[0].due_date,null);
});
test("UNO identifies value and collection category",()=>{
 const r=analyzeBusinessReality("Collect invoice ₹125,000 by tomorrow. Owner: Arjun Rao.",{now});
 assert.equal(r.commitments[0].kind,"collection");assert.equal(r.commitments[0].value,125000);
 assert.equal(r.commitments[0].due_date,"2026-12-18");
});
test("UNO returns an honest empty state for no detectable commitment",()=>{
 const r=analyzeBusinessReality("The office has three meeting rooms.",{now});
 assert.equal(r.commitments.length,0);assert.equal(r.status,"analysed");
});
test("UNO cycle reviews multiple records and makes no external action claim",()=>{
 const r=runModelUnoCycle([{id:"a",text:"Renewal must be confirmed by 2026-12-18. Owner: Mira Shah."},{id:"b",text:"Invoice payment is due today."}],{now});
 assert.equal(r.records_reviewed,2);assert.equal(r.commitments.length,2);
 assert.equal(r.execution.external_actions,0);assert.equal(r.execution.verified_external_outcomes,0);
});
