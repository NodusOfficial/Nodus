import { runModelAgent } from "../model-agent.js";
import { ACTIVE_OPPORTUNITIES, elapsedDays, makeFinding } from "./primitives.js";
const definition={id:"stalled-opportunity-agent",version:"1.2.0",domain:"commercial-opportunities",input_types:["opportunities","clients"],categories:["stalled_opportunity","commercial_blocker","deal_stall_reason"],objective:"Investigate commercial opportunities that have stopped progressing. Distinguish normal sales-cycle duration from genuine inactivity, identify missing buyer commitments and evidence-backed blockers, and explain the commercial consequence without guessing deal probability.",instructions:"Inspect opportunity stage, last activity, next step, value, currency, linked client status and relevant business memory. Look for stale proposals, repeated stage stagnation, absent buyer commitments, unresolved objections and inconsistent records. Do not call an opportunity lost or likely to close without explicit evidence. Do not duplicate a simple missing-next-step finding; that belongs to the opportunity-next-step specialist."};
export const opportunityAgent={...definition,async execute(records,context){
 const findings=[];
 for(const o of records.opportunities||[]){
  if(!ACTIVE_OPPORTUNITIES.has(o.stage))continue;
  const stamp=o.last_activity_at||o.updated_at,field=o.last_activity_at?"last_activity_at":"updated_at",age=elapsedDays(stamp,context.now);
  if(age===null||age<10)continue;
  const value=Number(o.value_amount),valueKnown=Number.isFinite(value)&&value>0;
  findings.push(makeFinding("stalled_opportunity","opportunity",o,"Opportunity has stalled: "+o.title,"The opportunity remains in "+o.stage+" with no recorded activity for "+age+" days."+(valueKnown?" Recorded value: "+o.currency+" "+value+".":" No reliable deal value is recorded."),"Review the buyer's current position, confirm whether the proposal is still active and record a dated next step.",Math.min(94,62+(o.stage==="proposal"||o.stage==="negotiation"?8:0)+Math.min(age,15)+(valueKnown?4:0)),[{entity_type:"opportunity",entity_id:o.id,field:"stage",value:o.stage},{entity_type:"opportunity",entity_id:o.id,field,value:stamp}]));
 }
 const model=await runModelAgent(context.ai,definition,records,context.assignedTask);
 return{findings:[...findings,...model.findings],metrics:{opportunities_examined:(records.opportunities||[]).length,stalled_detected:findings.length,reasoning_mode:model.mode,model_findings:model.findings.length}};
}};