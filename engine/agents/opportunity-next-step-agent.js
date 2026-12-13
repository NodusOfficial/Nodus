import { runModelAgent } from "../model-agent.js";
import { ACTIVE_OPPORTUNITIES, makeFinding } from "./primitives.js";
const definition={id:"opportunity-next-step-agent",version:"1.2.0",domain:"commercial-opportunities",input_types:["opportunities","clients"],categories:["missing_next_step","next_step_gap","proposal_follow_through"],objective:"Audit the integrity of next-step commitments across the active sales pipeline.",instructions:"For each active opportunity, inspect whether a concrete next step exists, whether it has an owner or date where available, whether the recorded step matches its stage, and whether a proposal or negotiation has a documented follow-through. Flag only actionable gaps. Do not infer that a customer agreed to anything."};
export const opportunityNextStepAgent={...definition,async execute(records,context){
 const findings=[];
 for(const o of records.opportunities||[]){
  if(!ACTIVE_OPPORTUNITIES.has(o.stage)||String(o.next_step||"").trim())continue;
  findings.push(makeFinding("missing_next_step","opportunity",o,"No committed next step: "+o.title,"This active "+o.stage+" opportunity has no next-step commitment recorded. The team cannot reliably see who should move it forward or what happens next.","Define the next buyer-facing milestone, assign an owner and record when it should happen.",o.stage==="proposal"||o.stage==="negotiation"?72:58,[{entity_type:"opportunity",entity_id:o.id,field:"stage",value:o.stage},{entity_type:"opportunity",entity_id:o.id,field:"next_step",value:o.next_step||""}]));
 }
 const model=await runModelAgent(context.ai,definition,records,context.assignedTask);
 return{findings:[...findings,...model.findings],metrics:{active_opportunities:(records.opportunities||[]).filter(x=>ACTIVE_OPPORTUNITIES.has(x.stage)).length,next_step_gaps:findings.length,reasoning_mode:model.mode,model_findings:model.findings.length}};
}};