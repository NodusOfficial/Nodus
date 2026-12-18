import test from "node:test";
import assert from "node:assert/strict";
import { collectBriefingSourceIds, buildDeterministicBriefingAnalysis } from "../engine/briefing-analysis.js";

const briefing={
 period_type:"weekly",period_start:"2026-12-07",period_end:"2026-12-14",
 content:{
  what_changed:[{id:"event-1",event_type:"commitment_updated"}],
  missed_deadlines:[{id:"commitment-1",title:"Proposal due",status:"active"}],
  outcomes_occurred:[{id:"outcome-1",commitment_id:"commitment-2",outcome:"Renewal completed"}],
  coverage:{commitments:4,tasks:8}
 }
};

test("briefing source collection extracts existing record identifiers only",()=>{
 assert.deepEqual(new Set(collectBriefingSourceIds(briefing.content)),new Set(["event-1","commitment-1","outcome-1","commitment-2"]));
});

test("native briefing analysis prioritises missed deadlines with exact source identifiers",()=>{
 const result=buildDeterministicBriefingAnalysis(briefing);
 assert.equal(result.status,"analysed");
 assert.equal(result.analysis_method,"deterministic");
 assert.equal(result.external_model_calls,0);
 assert.match(result.executive_summary,/1 changes, 1 missed deadlines/);
 assert.equal(result.priorities.length,1);
 assert.deepEqual(result.priorities[0].source_ids,["commitment-1"]);
 assert.match(result.priorities[0].recommended_next_step,/outcome evidence/);
 assert.equal(result.review_status,"requires_human_review");
 assert.ok(result.interpretation_limits.some(item=>item.includes("No external model was called")));
});

test("native briefing analysis does not invent a source when identifiers are absent",()=>{
 const result=buildDeterministicBriefingAnalysis({period_type:"daily",content:{what_changed:[{event_type:"unknown"}]}});
 assert.equal(result.status,"insufficient_source_evidence");
 assert.equal(result.external_model_calls,0);
 assert.deepEqual(result.summary_source_ids,[]);
 assert.equal(result.priorities.length,0);
 assert.match(result.uncertainties[0].evidence_needed,/stable source references/);
});

test("native briefing analysis marks unverified status as uncertainty",()=>{
 const result=buildDeterministicBriefingAnalysis({period_type:"daily",content:{missed_deadlines:[{id:"commitment-9",title:"Invoice follow-up"}]}});
 assert.equal(result.uncertainties.length,1);
 assert.match(result.uncertainties[0].unknown,/independently verified/);
});
