import test from "node:test";
import assert from "node:assert/strict";
import { buildPublicBrief } from "../engine/public-brief.js";
const source="Two proposals have no recorded follow-up date. The team has not assigned an owner for the renewal review.";
test("public brief keeps only exact source-matched facts and cited actions",async()=>{
 let calls=0;
 const AI={async run(){calls++;return {response:JSON.stringify(calls===1?{
  title:"Follow-up control brief",summary:"Two follow-up records need review.",
  facts:[{claim:"Two proposals lack a follow-up date",source_quote:"Two proposals have no recorded follow-up date."},{claim:"Revenue has declined",source_quote:"Revenue declined by 20 percent."}],
  assumptions:["The missing dates may reflect a process gap."],unknowns:["Which proposals are affected?"],contradictions:[],
  actions:[{action:"Assign an owner to review the renewal",reason:"No owner is recorded.",basis_quotes:["The team has not assigned an owner for the renewal review."]}]
 }:{
  rejected_fact_quotes:[],rejected_action_texts:[],missing_material_unknowns:["The relevant customer names are not supplied."],review_note:"The proposed items are tied to supplied text."
 })}}};
 const result=await buildPublicBrief({AI,situation:source,objective:"Identify operational gaps"});
 assert.equal(calls,2);
 assert.equal(result.status,"review_required");
 assert.equal(result.asset.facts.length,1);
 assert.equal(result.asset.actions.length,1);
 assert.equal(result.asset.lifecycle,"ephemeral_preview");
 assert.equal(result.verification.external_truth_verified,false);
 assert.match(result.asset.markdown,/not independently established/);
});
test("public brief rejects model output with unsupported source quotations",async()=>{
 const AI={async run(){return {response:JSON.stringify({title:"Brief",summary:"Summary",facts:[{claim:"Made-up fact",source_quote:"This text is not in the source."}],assumptions:[],unknowns:[],contradictions:[],actions:[]})}}};
 await assert.rejects(()=>buildPublicBrief({AI,situation:source}),/structured|empty|exceeded|not/i);
});
