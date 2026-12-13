import { runModelAgent } from "../model-agent.js";
const ACTIVE=new Set(["new","qualified","proposal","negotiation"]);
const definition={id:"pipeline-quality-agent",domain:"commercial-opportunities",categories:["pipeline_visibility","pipeline_data_quality"]};
export const pipelineQualityAgent={...definition,version:"1.0.0",async execute(records,context){
 const missing=(records.opportunities||[]).filter(x=>ACTIVE.has(x.stage)&&(x.value_amount===null||x.value_amount===undefined||x.value_amount===""));
 const deterministic=missing.length>=2?[{fingerprint:"pipeline_quality:missing_value:workspace",category:"pipeline_visibility",source_type:"opportunity",source_id:missing[0].id,title:"Active pipeline contains unquantified opportunities",rationale:missing.length+" active opportunities have no recorded value, limiting portfolio prioritisation.",next_action:"Add estimated values and currencies; mark estimates clearly where exact amounts are unknown.",priority_score:58,evidence:missing.slice(0,10).map(x=>({entity_type:"opportunity",entity_id:x.id,field:"value_amount",value:x.value_amount??""}))}]:[];
 const model=await runModelAgent(context.ai,definition,records);
 return{findings:[...deterministic,...model.findings],metrics:{active_opportunities:(records.opportunities||[]).filter(x=>ACTIVE.has(x.stage)).length,unquantified_opportunities:missing.length,reasoning_mode:model.mode,model_findings:model.findings.length}};
}};
