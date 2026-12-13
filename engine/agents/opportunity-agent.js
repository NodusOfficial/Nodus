import { analyseOperations } from "../intelligence.js";
import { runModelAgent } from "../model-agent.js";
const definition={id:"stalled-opportunity-agent",domain:"commercial-opportunities",categories:["commercial_blocker","deal_stall_reason"]};
export const opportunityAgent={...definition,version:"1.0.0",async execute(records,context){
 const deterministic=analyseOperations(records,context.now).filter(x=>x.category==="stalled_opportunity");
 const model=await runModelAgent(context.ai,definition,records);
 return{findings:[...deterministic,...model.findings],metrics:{opportunities_examined:(records.opportunities||[]).length,reasoning_mode:model.mode,model_findings:model.findings.length}};
}};
