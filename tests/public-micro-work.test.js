import test from "node:test";
import assert from "node:assert/strict";
import { analyzeBusinessReality, runModelUnoCycle } from "../engine/model-uno.js";
const now=new Date("2026-12-17T12:00:00.000Z");
test("Model UNO analyses explicit business commitments without a model binding",()=>{
 const result=analyzeBusinessReality("We promised a revised quotation by 2026-12-15. Owner: Maya Chen. Invoice payment is due tomorrow.",{now});
 assert.equal(result.engine,"NODUS Model UNO");
 assert.equal(result.external_models_used,false);
 assert.equal(result.commitments.length,2);
 assert.equal(result.commitments[0].owner,"Maya Chen");
 assert.equal(result.commitments[0].risk.level,"overdue");
});
test("Model UNO does not invent owners or deadlines",()=>{
 const result=analyzeBusinessReality("The team must follow up with the retailer.",{now});
 assert.equal(result.commitments[0].owner,null);
 assert.equal(result.commitments[0].due_date,null);
 assert.deepEqual(result.commitments[0].missing_fields,["owner","deadline"]);
});
test("Model UNO cycle proposes internal review but performs no external action",()=>{
 const result=runModelUnoCycle([{id:"x",text:"Renewal must be confirmed by 2026-12-18. Owner: Mira Shah."}],{now});
 assert.equal(result.status,"cycle_completed");
 assert.equal(result.execution.external_actions,0);
 assert.equal(result.execution.verified_external_outcomes,0);
});
