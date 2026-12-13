import test from "node:test";
import assert from "node:assert/strict";
import { analyzeCommercialSystem } from "../engine/commercial-intelligence.js";

const now = new Date("2026-12-09T12:00:00.000Z");
test("ranks commercial exposure from explicit evidence and explains every component", () => {
  const result = analyzeCommercialSystem({ workspaceId:"tenant-a", now, leads:[
    { id:"a", company:"Acme", stage:"proposal", need:"Sales operations", deal_value:12000, currency:"USD", created_at:"2026-11-01T00:00:00Z", next_follow_up_at:"2026-12-01T00:00:00Z" },
    { id:"b", company:"Beta", stage:"new", need:"", created_at:"2026-12-08T00:00:00Z" }
  ]});
  const acme = result.priority_opportunities.find(x=>x.lead_id==="a");
  assert.equal(acme.exposure_band, "critical");
  assert.ok(acme.findings.some(x=>x.code==="follow_up_overdue"));
  assert.equal(result.summary.flagged_open_value_by_currency.USD, 12000);
  assert.equal(result.methodology, "deterministic_evidence_weighted_operational_exposure_v1");
});
test("never combines currencies or calls flagged value a forecast", () => {
  const result = analyzeCommercialSystem({ workspaceId:"tenant-a", now, leads:[
    {id:"usd",stage:"proposal",deal_value:100,currency:"USD",next_follow_up_at:"2026-12-01T00:00:00Z"},
    {id:"eur",stage:"qualified",deal_value:200,currency:"EUR",next_follow_up_at:"2026-12-01T00:00:00Z"}
  ]});
  assert.deepEqual(result.summary.flagged_open_value_by_currency,{USD:100,EUR:200});
  assert.ok(result.interpretation_limits.some(x=>x.includes("not forecast revenue")));
});
test("recent real customer activity resets inactivity; admin edits do not", () => {
  const result = analyzeCommercialSystem({ workspaceId:"tenant-a", now, leads:[
    {id:"lead",stage:"qualified",created_at:"2026-11-01T00:00:00Z",updated_at:"2026-12-09T11:00:00Z"}
  ], activities:[
    {lead_id:"lead",activity_type:"opportunity_updated",created_at:"2026-12-09T11:00:00Z"},
    {lead_id:"lead",activity_type:"customer_call",created_at:"2026-12-08T11:00:00Z"}
  ]});
  assert.equal(result.priority_opportunities[0].age_since_customer_touch_days,1);
  assert.equal(result.priority_opportunities[0].findings.some(x=>x.code==="no_recent_customer_activity"),false);
});
test("requires tenant, valid clock and array inputs", () => {
  assert.throws(()=>analyzeCommercialSystem({leads:[]}),/workspaceId/);
  assert.throws(()=>analyzeCommercialSystem({workspaceId:"t",leads:{}}),/arrays/);
  assert.throws(()=>analyzeCommercialSystem({workspaceId:"t",now:"invalid"}),/timestamp/);
});
test("small samples do not produce broad portfolio diagnoses", () => {
  const result = analyzeCommercialSystem({workspaceId:"tenant-a",now,leads:[
    {id:"one",stage:"new",created_at:"2026-11-01T00:00:00Z"},
    {id:"two",stage:"new",created_at:"2026-11-01T00:00:00Z"}
  ]});
  assert.deepEqual(result.diagnostics,[]);
});
test("reports closed outcomes and currency-safe recorded values without inflating open pipeline", () => {
  const result = analyzeCommercialSystem({ workspaceId:"tenant-a", now, leads:[
    {id:"won-usd",stage:"won",deal_value:12000,currency:"USD"},
    {id:"lost-usd",stage:"lost",deal_value:5000,currency:"USD"},
    {id:"open-eur",stage:"proposal",deal_value:7000,currency:"EUR",next_follow_up_at:"2026-12-20T12:00:00Z"}
  ]});
  assert.equal(result.summary.closed_won_opportunities,1);
  assert.equal(result.summary.closed_lost_opportunities,1);
  assert.equal(result.summary.closed_outcomes_count,2);
  assert.equal(result.summary.closed_won_share_pct,50);
  assert.deepEqual(result.summary.recorded_won_value_by_currency,{USD:12000});
  assert.deepEqual(result.summary.recorded_lost_value_by_currency,{USD:5000});
  assert.deepEqual(result.summary.open_pipeline_value_by_currency,{EUR:7000});
  assert.ok(result.interpretation_limits.some(x=>x.includes("not a cohort conversion rate")));
});

test("unknown activity types do not reset commercial customer-touch recency",()=>{
 const result=analyzeCommercialSystem({workspaceId:"tenant-a",now,leads:[{id:"lead-unknown",stage:"qualified",created_at:"2026-11-01T00:00:00Z"}],activities:[{lead_id:"lead-unknown",activity_type:"internal_note",created_at:"2026-12-09T11:00:00Z"}]});
 const row=result.priority_opportunities.find(x=>x.lead_id==="lead-unknown");
 assert.equal(row.age_since_customer_touch_days,38);
 assert.ok(row.findings.some(x=>x.code==="no_recent_customer_activity"));
});
