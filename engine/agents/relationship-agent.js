import { analyseOperations } from "../intelligence.js";
import { runModelAgent } from "../model-agent.js";
const definition={id:"client-engagement-agent",version:"1.1.0",domain:"client-relationships",input_types:["clients","projects","tasks","opportunities"],categories:["client_attention","relationship_change"],objective:"Assess client relationship continuity and account attention using linked operational records.",instructions:"Inspect last-contact dates, account status, active work, open tasks, open opportunities and available client notes. Distinguish a quiet but healthy account from an account with concrete neglect signals. Explain which records support concern. Never infer sentiment, churn probability or customer dissatisfaction from silence alone."};
export const relationshipAgent={...definition,version:"1.0.0",async execute(records,context){
 const deterministic=analyseOperations(records,context.now).filter(x=>x.category==="client_attention");
 const model=await runModelAgent(context.ai,definition,records);
 return{findings:[...deterministic,...model.findings],metrics:{clients_examined:(records.clients||[]).length,reasoning_mode:model.mode,model_findings:model.findings.length}};
}};
