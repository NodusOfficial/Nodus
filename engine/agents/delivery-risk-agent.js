import { analyseOperations } from "../intelligence.js";
import { runModelAgent } from "../model-agent.js";
const definition={id:"project-risk-agent",version:"1.1.0",domain:"delivery-and-workload-risk",input_types:["projects","tasks","clients"],categories:["project_risk","project_drift","delivery_risk","milestone_dependency"],objective:"Identify project delivery risks and dependencies before they become missed commitments.",instructions:"Inspect project status, due dates, update recency, linked tasks, blocked work, ownership and client context. Identify overdue milestones, stale project state, blocked dependencies and mismatches between project status and task state. Do not invent deadlines, contractual promises or delivery impact."};
export const deliveryRiskAgent={...definition,version:"1.0.0",async execute(records,context){
 const deterministic=analyseOperations(records,context.now).filter(x=>["project_risk","project_drift"].includes(x.category));
 const model=await runModelAgent(context.ai,definition,records);
 return{findings:[...deterministic,...model.findings],metrics:{projects_examined:(records.projects||[]).length,reasoning_mode:model.mode,model_findings:model.findings.length}};
}};
