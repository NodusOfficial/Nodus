import { buildCentralIntelligenceReview } from "./central-intelligence.js";

export function buildCustomerSalesReview({workspaceId,leads,activities=[],outcomes=[],recommendationFeedback=[],businessProfile=null,now=new Date(),staleAfterDays=7,objective}={}) {
 const review=buildCentralIntelligenceReview({workspaceId,leads,activities,outcomes,recommendationFeedback,businessProfile,now,staleAfterDays,objective});
 const {central,businessTwin,commercial,sales,verification,forecast,outcomeSummary}=review;
 return {
  generated_at:sales.generated_at,
  summary:sales.summary,
  priorities:sales.lead_reviews.slice(0,25),
  proposals:verification.verified.map(p=>({...p,requires_human_approval:true,execution:"internal_task_only"})),
  forecast,
  verification:{...verification.summary,rejected_recommendations:verification.rejected.map(p=>({lead_id:p.lead_id,reason:p.reason,challenge:p.verification.challenge,challenge_result:p.verification.challenge_result})),policy:"Only recommendations that pass independent deterministic validation are published or converted into internal tasks."},
  business_twin:businessTwin,
  commercial_intelligence:commercial,
  central_intelligence:central,
  outcome_feedback:outcomeSummary,
  autonomy:sales.autonomy
 };
}
export function taskPriority(score){return score>=70?"urgent":score>=45?"high":score>=20?"normal":"low";}
