// Workspace-scoped sales intelligence. Deterministic scoring is authoritative; model output is advisory.
import { analyzeSalesPipeline } from "./sales-agent.js";
import { analyzeCommercialSystem } from "./commercial-intelligence.js";
import { buildBusinessTwin } from "./business-twin.js";

export function buildCustomerSalesReview({workspaceId,leads,activities=[],now=new Date(),staleAfterDays=7}={}) {
 if(!workspaceId) throw new Error("workspaceId is required");
 const twin=buildBusinessTwin({workspaceId,leads,activities,now,staleAfterDays});
 const commercial=analyzeCommercialSystem({workspaceId,leads,activities,now,staleAfterDays});
 const result=analyzeSalesPipeline({tenantId:workspaceId,leads,activities,now,policy:{stale_after_days:staleAfterDays}});
 return {
  generated_at:result.generated_at,
  summary:result.summary,
  priorities:result.lead_reviews.slice(0,25),
  proposals:result.proposals.map(p=>({...p,requires_human_approval:true,execution:"internal_task_only"})),
  business_twin:twin,
  commercial_intelligence:commercial,
  autonomy:result.autonomy
 };
}
export function taskPriority(score){return score>=70?"urgent":score>=45?"high":score>=20?"normal":"low";}
