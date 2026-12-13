import { analyseOperations } from "../intelligence.js";
import { runModelAgent } from "../model-agent.js";
const definition={id:"opportunity-next-step-agent",version:"1.1.0",domain:"commercial-opportunities",input_types:["opportunities","clients"],categories:["missing_next_step","next_step_gap","proposal_follow_through"],objective:"Audit the integrity of next-step commitments across the active sales pipeline.",instructions:"For each active opportunity, inspect whether a concrete next step exists, whether it has an owner or date where available, whether the recorded step matches its stage, and whether a proposal or negotiation has a documented follow-through. Flag only actionable gaps. Do not infer that a customer agreed to anything."};
export const opportunityNextStepAgent={...definition,version:"1.0.0",async execute(records,context){
 const deterministic=analyseOperations(records,context.now).filter(x=>x.category==="missing_next_step");
 const model=await runModelAgent(context.ai,definition,records);
 return{findings:[...deterministic,...model.findings],metrics:{opportunities_examined:(records.opportunities||[]).length,reasoning_mode:model.mode,model_findings:model.findings.length}};
}};
