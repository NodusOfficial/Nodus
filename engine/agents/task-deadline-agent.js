import { analyseOperations } from "../intelligence.js";
import { runModelAgent } from "../model-agent.js";
const definition={id:"task-deadline-agent",domain:"delivery-and-workload-risk",categories:["task_deadline_risk","overdue_work_signal"]};
export const taskDeadlineAgent={...definition,version:"1.0.0",async execute(records,context){
 const deterministic=analyseOperations(records,context.now).filter(x=>x.category==="overdue_work");
 const model=await runModelAgent(context.ai,definition,records);
 return{findings:[...deterministic,...model.findings],metrics:{tasks_examined:(records.tasks||[]).length,reasoning_mode:model.mode,model_findings:model.findings.length}};
}};
