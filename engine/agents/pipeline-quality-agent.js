import { runModelAgent } from "../model-agent.js";
import { ACTIVE_OPPORTUNITIES, makeFinding } from "./primitives.js";
const definition={id:"pipeline-quality-agent",version:"1.2.0",domain:"commercial-opportunities",input_types:["opportunities","clients"],categories:["pipeline_visibility","pipeline_data_quality"],objective:"Measure pipeline data completeness and detect distortions that make prioritisation unreliable.",instructions:"Inspect active opportunity stage, amount, currency, client link, last activity and next step. Identify missing or inconsistent commercial fields and concentration or visibility blind spots. Do not estimate deal values or probabilities. Distinguish missing data from zero value."};
export const pipelineQualityAgent={...definition,async execute(records,context){
 const findings=[];
 for(const o of records.opportunities||[]){
  if(!ACTIVE_OPPORTUNITIES.has(o.stage))continue;
  const missing=[];
  if(o.value_amount===null||o.value_amount===undefined||o.value_amount==="")missing.push({field:"value_amount",value:o.value_amount??"",label:"deal value"});
  if(!String(o.currency||"").trim())missing.push({field:"currency",value:o.currency??"",label:"currency"});
  if(!o.client_id)missing.push({field:"client_id",value:o.client_id??"",label:"linked client"});
  if(!missing.length)continue;
  findings.push(makeFinding("pipeline_data_quality","opportunity",o,"Pipeline record is incomplete: "+o.title,"The active opportunity is missing "+missing.map(x=>x.label).join(", ")+". Its commercial importance may be difficult to compare reliably with other opportunities.","Complete the missing commercial fields. Use clearly labelled estimates rather than presenting unknown values as facts.",Math.min(78,50+missing.length*8),[{entity_type:"opportunity",entity_id:o.id,field:"stage",value:o.stage},...missing.map(x=>({entity_type:"opportunity",entity_id:o.id,field:x.field,value:x.value}))]));
 }
 const model=await runModelAgent(context.ai,definition,records,context.assignedTask);
 return{findings:[...findings,...model.findings],metrics:{active_opportunities:(records.opportunities||[]).filter(o=>ACTIVE_OPPORTUNITIES.has(o.stage)).length,incomplete_records:findings.length,reasoning_mode:model.mode,model_findings:model.findings.length}};
}};