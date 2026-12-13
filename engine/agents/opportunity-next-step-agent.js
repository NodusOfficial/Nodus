import { analyseOperations } from "../intelligence.js";
import { runModelAgent } from "../model-agent.js";
const definition={id:"opportunity-next-step-agent",domain:"commercial-opportunities",categories:["next_step_gap","proposal_follow_through"]};
export const opportunityNextStepAgent={...definition,version:"1.0.0",async execute(records,context){
 const deterministic=analyseOperations(records,context.now).filter(x=>x.category==="missing_next_step");
 const model=await runModelAgent(context.ai,definition,records);
 return{findings:[...deterministic,...model.findings],metrics:{opportunities_examined:(records.opportunities||[]).length,reasoning_mode:model.mode,model_findings:model.findings.length}};
}};
