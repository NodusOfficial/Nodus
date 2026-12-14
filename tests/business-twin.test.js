import test from "node:test";
import assert from "node:assert/strict";
import { buildBusinessTwin } from "../engine/business-twin.js";
import { buildCustomerSalesReview } from "../engine/customer-sales.js";

const now = new Date("2026-12-09T12:00:00.000Z");

test("Business Twin keeps pipeline values separate by currency", () => {
  const twin = buildBusinessTwin({ workspaceId:"tenant-a", now, leads:[
    {id:"a",company:"Acme",stage:"proposal",deal_value:100,currency:"USD",created_at:"2026-12-01T00:00:00.000Z"},
    {id:"b",company:"Beta",stage:"qualified",deal_value:200,currency:"EUR",created_at:"2026-12-01T00:00:00.000Z"}
  ]});
  assert.deepEqual(twin.metrics.open_pipeline_value_by_currency,{USD:100,EUR:200});
  assert.equal(twin.metrics.active_opportunities,2);
  assert.equal(twin.evidence_quality.status,"clean");
});

test("Business Twin flags bad records instead of inventing values", () => {
  const twin = buildBusinessTwin({workspaceId:"tenant-a",now,leads:[
    {id:"a",stage:"mystery",deal_value:"unknown",currency:"USD"},
    {id:"a",stage:"new"},
    {id:"b",stage:"new",deal_value:50,currency:"US"}
  ],activities:[{id:"orphan",lead_id:"missing",activity_type:"email"}]});
  const codes=twin.anomalies.map(x=>x.code);
  assert.ok(codes.includes("unknown_stage"));
  assert.ok(codes.includes("duplicate_lead_id"));
  assert.ok(codes.includes("invalid_deal_value"));
  assert.ok(codes.includes("orphan_activity"));
  assert.equal(twin.metrics.open_pipeline_value_by_currency.USD,undefined);
  assert.equal(twin.evidence_quality.status,"review_required");
});

test("Business Twin builds a tenant-scoped relationship graph", () => {
  const twin=buildBusinessTwin({workspaceId:"tenant-a",now,leads:[
    {id:"lead-1",company:"Acme Ltd",stage:"contacted",created_at:"2026-12-08T00:00:00.000Z"}
  ],activities:[{id:"act-1",lead_id:"lead-1",activity_type:"meeting",created_at:"2026-12-08T10:00:00.000Z"}]});
  assert.equal(twin.workspace_id,"tenant-a");
  assert.ok(twin.graph.edges.some(x=>x.type==="has_opportunity"));
  assert.ok(twin.graph.edges.some(x=>x.type==="has_activity"));
});

test("Customer sales review includes the Business Twin used by the live agent", () => {
  const review=buildCustomerSalesReview({workspaceId:"tenant-a",leads:[],activities:[],now});
  assert.equal(review.business_twin.workspace_id,"tenant-a");
  assert.equal(review.business_twin.metrics.leads_received,0);
});

test("Business Twin follows the workspace staleness policy", () => {
  const leads=[{id:"lead-stale",stage:"qualified",created_at:"2026-12-06T00:00:00.000Z"}];
  const standard=buildBusinessTwin({workspaceId:"tenant-a",now,leads,staleAfterDays:7});
  const strict=buildBusinessTwin({workspaceId:"tenant-a",now,leads,staleAfterDays:2});
  assert.equal(standard.metrics.stale_opportunities,0);
  assert.equal(strict.metrics.stale_opportunities,1);
  assert.equal(strict.metrics.stale_after_days,2);
});

test("administrative edits do not reset customer-touch recency in the Business Twin", () => {
  const twin=buildBusinessTwin({workspaceId:"tenant-a",now,staleAfterDays:2,leads:[
    {id:"lead-1",stage:"qualified",created_at:"2026-12-01T00:00:00.000Z",updated_at:"2026-12-09T11:00:00.000Z"}
  ],activities:[
    {id:"admin-1",lead_id:"lead-1",activity_type:"opportunity_updated",created_at:"2026-12-09T11:00:00.000Z"}
  ]});
  assert.equal(twin.metrics.stale_opportunities,1);
});

test("live customer review includes commercial diagnosis and evidence limits", () => {
  const review=buildCustomerSalesReview({workspaceId:"tenant-a",now,leads:[
    {id:"lead-1",company:"Acme",stage:"proposal",need:"CRM rollout",deal_value:1000,currency:"USD",created_at:"2026-11-01T00:00:00.000Z",next_follow_up_at:"2026-12-01T00:00:00.000Z"}
  ]});
  assert.equal(review.commercial_intelligence.workspace_id,"tenant-a");
  assert.equal(review.commercial_intelligence.priority_opportunities[0].lead_id,"lead-1");
  assert.ok(review.commercial_intelligence.interpretation_limits.some(x=>x.includes("not close probabilities")));
});

test("recent customer activity prevents a stale-opportunity finding", () => {
  const twin=buildBusinessTwin({workspaceId:"tenant-a",now,staleAfterDays:2,leads:[
    {id:"lead-recent",stage:"qualified",created_at:"2026-12-01T00:00:00.000Z"}
  ],activities:[
    {id:"touch-1",lead_id:"lead-recent",activity_type:"customer_email",created_at:"2026-12-08T10:00:00.000Z"}
  ]});
  assert.equal(twin.metrics.stale_opportunities,0);
});

test("unknown activity types do not reset Business Twin customer-touch recency",()=>{
 const twin=buildBusinessTwin({workspaceId:"tenant-a",now,staleAfterDays:2,leads:[{id:"lead-unknown",stage:"qualified",created_at:"2026-12-01T00:00:00.000Z"}],activities:[{id:"internal-1",lead_id:"lead-unknown",activity_type:"internal_note",created_at:"2026-12-09T11:00:00.000Z"}]});
 assert.equal(twin.metrics.stale_opportunities,1);
});

test("Business Twin integrates customer-entered Business Memory into the operating context graph", () => {
  const twin=buildBusinessTwin({
    workspaceId:"tenant-a",now,leads:[{id:"lead-1",company:"Buyer Co",stage:"qualified",created_at:"2026-12-08T00:00:00.000Z"}],
    businessProfile:{company:"Northstar Supply",industry:"Wholesale distribution",revenue_model:"B2B recurring supply",target_customers:"Regional retailers",sales_process:"Qualification → sample → proposal",profile_status:"complete"}
  });
  assert.equal(twin.business_context.source,"customer_entered_business_profile");
  assert.equal(twin.business_context.industry,"Wholesale distribution");
  assert.equal(twin.business_context.profile_status,"complete");
  assert.ok(twin.graph.nodes.some(node=>node.type==="business"&&node.label==="Northstar Supply"));
  assert.ok(twin.graph.edges.some(edge=>edge.type==="tracks_opportunity"&&edge.to==="lead:lead-1"));
});
