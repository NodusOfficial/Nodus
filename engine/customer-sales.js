// Workspace-scoped sales intelligence. Deterministic scoring is authoritative; model output is advisory.
import { analyzeSalesPipeline } from "./sales-agent.js";
import { analyzeCommercialSystem } from "./commercial-intelligence.js";
import { buildBusinessTwin } from "./business-twin.js";
import { verifySalesProposals } from "./recommendation-verifier.js";
import { buildRevenueForecast } from "./revenue-forecast.js";

export function buildCustomerSalesReview({workspaceId,leads,activities=[],now=new Date(),staleAfterDays=7}={}) {
 if(!workspaceId) throw new Error("workspaceId is required");
 const twin=buildBusinessTwin({workspaceId,leads,activities,now,staleAfterDays});
 const commercial=analyzeCommercialSystem({workspaceId,leads,activities,now,staleAfterDays});
 const result=analyzeSalesPipeline({tenantId:workspaceId,leads,activities,now,policy:{stale_after_days:staleAfterDays}});
 const verification=verifySalesProposals({proposals:result.proposals,leads,activities,now,staleAfterDays});
 const forecast=buildRevenueForecast(commercial.summary);
 return {
  generated_at:result.generated_at,
  summary:result.summary,
  priorities:result.lead_reviews.slice(0,25),
  proposals:verification.verified.map(p=>({...p,requires_human_approval:true,execution:"internal_task_only"})),
  forecast,
  verification:{...verification.summary,rejected_recommendations:verification.rejected.map(p=>({lead_id:p.lead_id,reason:p.reason,challenge:p.verification.challenge,challenge_result:p.verification.challenge_result})),policy:verification.policy},
  business_twin:twin,
  commercial_intelligence:commercial,
  autonomy:result.autonomy
 };
}
export function taskPriority(score){return score>=70?"urgent":score>=45?"high":score>=20?"normal":"low";}
