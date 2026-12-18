import test from "node:test";
import assert from "node:assert/strict";
import { analyzeBusinessReality, runModelUnoCycle } from "../engine/model-uno.js";

const now=new Date("2026-12-18T12:00:00.000Z");

test("extracts an explicit overdue proposal with source span, owner and deadline",()=>{
 const result=analyzeBusinessReality("We promised the revised quotation by 2026-12-15. Owner: Maya Chen.",{now,sourceId:"note-1"});
 assert.equal(result.external_model_calls,0);
 assert.equal(result.commitments.length,1);
 const item=result.commitments[0];
 assert.equal(item.kind,"proposal");
 assert.equal(item.deadline,"2026-12-15");
 assert.equal(item.owner,"Maya Chen");
 assert.equal(item.risk_level,"overdue");
 assert.equal(item.priority,"critical");
 assert.match(item.source.snippet,/revised quotation/);
 assert.ok(item.source.end>item.source.start);
});

test("does not turn generic modal language into a commitment",()=>{
 const result=analyzeBusinessReality("The office must remain clean. The team should be careful during meetings.",{now});
 assert.equal(result.commitments.length,0);
});

test("keeps missing owner and deadline unknown",()=>{
 const result=analyzeBusinessReality("The team must follow up with the retailer.",{now});
 assert.equal(result.commitments.length,1);
 assert.equal(result.commitments[0].owner,null);
 assert.equal(result.commitments[0].deadline,null);
 assert.deepEqual(result.commitments[0].missing_fields,["owner","deadline"]);
 assert.equal(result.commitments[0].confidence,"low");
});

test("extracts a collection amount and an unambiguous relative deadline",()=>{
 const result=analyzeBusinessReality("Collect invoice ₹125,000 by tomorrow. Owner: Arjun Rao.",{now});
 const item=result.commitments[0];
 assert.equal(item.kind,"collection");
 assert.equal(item.value_amount,125000);
 assert.equal(item.currency,"INR");
 assert.equal(item.deadline,"2026-12-19");
 assert.equal(item.owner,"Arjun Rao");
});

test("does not infer currency from an ambiguous dollar symbol",()=>{
 const result=analyzeBusinessReality("Collect invoice $1,250 by 2026-12-20. Owner: Arjun Rao.",{now});
 assert.equal(result.commitments[0].value_amount,1250);
 assert.equal(result.commitments[0].currency,null);
 assert.equal(result.commitments[0].currency_symbol,"$");
});

test("leaves ambiguous numeric dates unresolved",()=>{
 const result=analyzeBusinessReality("Deliver the order by 04/05/2027. Owner: Maya Chen.",{now});
 assert.equal(result.commitments.length,1);
 assert.equal(result.commitments[0].deadline,null);
 assert.ok(result.commitments[0].missing_fields.includes("deadline"));
});

test("labels blocked and reported-complete statements without treating them as verified",()=>{
 const blocked=analyzeBusinessReality("The proposal is blocked pending approval. Owner: Maya Chen.",{now});
 assert.equal(blocked.commitments[0].status,"reported_blocked");
 assert.equal(blocked.commitments[0].risk_level,"blocked");
 const complete=analyzeBusinessReality("The revised quotation has been sent successfully. Owner: Maya Chen.",{now});
 assert.equal(complete.commitments[0].status,"reported_complete");
 assert.equal(complete.commitments[0].risk_level,"not_open");
 assert.ok(complete.limitations.some(x=>x.includes("not independently verified")));
});

test("rejects invalid timestamps and oversized input",()=>{
 assert.throws(()=>analyzeBusinessReality("Send proposal",{now:"not-a-date"}),/valid analysis timestamp/);
 assert.throws(()=>analyzeBusinessReality("x".repeat(12001),{now}),/12,000 character limit/);
});

test("cycle preserves record identity and performs no writes or external actions",()=>{
 const result=runModelUnoCycle([{id:"a",text:"Renewal must be confirmed by 2026-12-20. Owner: Mira Shah."},{id:"b",text:"The office has three meeting rooms."}],{now});
 assert.equal(result.records_reviewed,2);
 assert.equal(result.commitments.length,1);
 assert.equal(result.commitments[0].record_id,"a");
 assert.equal(result.execution.external_actions,0);
 assert.equal(result.execution.persistent_writes,0);
 assert.equal(result.external_model_calls,0);
});
