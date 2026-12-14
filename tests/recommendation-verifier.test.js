import test from "node:test";
import assert from "node:assert/strict";
import {verifySalesProposals} from "../engine/recommendation-verifier.js";
import {buildCustomerSalesReview} from "../engine/customer-sales.js";
const now=new Date("2026-12-12T12:00:00.000Z");
test("verifier accepts an overdue follow-up with a dated source record",()=>{
 const lead={id:"l1",stage:"proposal",next_follow_up_at:"2026-12-01T10:00:00.000Z",created_at:"2026-11-01T10:00:00.000Z"};
 const proposal={lead_id:"l1",reason:"overdue_follow_up",evidence:[{finding:"follow_up_overdue",field:"next_follow_up_at",value:lead.next_follow_up_at}]};
 const r=verifySalesProposals({proposals:[proposal],leads:[lead],now});
 assert.equal(r.summary.verified,1);assert.equal(r.verified[0].verification.confidence_score,99);assert.ok(r.verified[0].verification.expected_outcome);
});
test("verifier rejects a recommendation whose evidence does not match the source record",()=>{
 const lead={id:"l4",stage:"proposal",next_follow_up_at:"2026-12-01T10:00:00.000Z",created_at:"2026-11-01T10:00:00.000Z"};
 const proposal={lead_id:"l4",reason:"overdue_follow_up",evidence:[{finding:"follow_up_overdue",field:"next_follow_up_at",value:"2026-12-20T10:00:00.000Z"}]};
 const r=verifySalesProposals({proposals:[proposal],leads:[lead],now});
 assert.equal(r.summary.rejected,1);assert.equal(r.verified.length,0);
});
test("verifier rejects a stale-deal recommendation contradicted by recent customer activity",()=>{
 const lead={id:"l2",stage:"proposal",created_at:"2026-11-01T10:00:00.000Z"};
 const proposal={lead_id:"l2",reason:"no_recent_customer_activity",evidence:[{finding:"no_recent_customer_activity"}]};
 const r=verifySalesProposals({proposals:[proposal],leads:[lead],activities:[{id:"a1",lead_id:"l2",activity_type:"customer_call",created_at:"2026-12-11T10:00:00.000Z"}],now});
 assert.equal(r.summary.rejected,1);assert.equal(r.verified.length,0);
});
test("verifier rejects recommendations for missing leads and closed opportunities",()=>{
 const proposals=[{lead_id:"missing",reason:"missing_next_step",evidence:[{finding:"next_step_missing"}]},{lead_id:"closed",reason:"missing_next_step",evidence:[{finding:"next_step_missing"}]}];
 const leads=[{id:"closed",stage:"won",created_at:"2026-11-01T00:00:00.000Z"}];
 const r=verifySalesProposals({proposals,leads,now});
 assert.equal(r.summary.rejected,2);
});
test("customer review publishes only independently verified proposals",()=>{
 const leads=[{id:"l3",name:"A",stage:"proposal",need:"Need",created_at:"2026-11-01T00:00:00.000Z",next_follow_up_at:""}];
 const review=buildCustomerSalesReview({workspaceId:"w1",leads,now});
 assert.equal(review.proposals.length,1);
 assert.equal(review.proposals[0].verification.status,"verified");
 assert.equal(review.verification.verified,1);assert.equal(review.forecast.status,"withheld");
});

test("unknown activity types cannot defeat a no-recent-customer-activity finding",()=>{
 const lead={id:"l5",stage:"proposal",created_at:"2026-11-01T10:00:00.000Z"};
 const proposal={lead_id:"l5",reason:"no_recent_customer_activity",evidence:[{finding:"no_recent_customer_activity",field:"last_customer_activity",value:"2026-11-01T10:00:00.000Z"}]};
 const r=verifySalesProposals({proposals:[proposal],leads:[lead],activities:[{id:"a2",lead_id:"l5",activity_type:"internal_note",created_at:"2026-12-11T10:00:00.000Z"}],now});
 assert.equal(r.summary.verified,1);
 assert.match(r.verified[0].verification.challenge_result,/does not establish buyer disinterest/);
});
