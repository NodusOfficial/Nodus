import { analyseOperations } from "../intelligence.js";
import { runModelAgent } from "../model-agent.js";
const definition={id:"task-deadline-agent",version:"1.1.0",domain:"delivery-and-workload-risk",input_types:["tasks","projects","clients"],categories:["overdue_work","task_deadline_risk","overdue_work_signal"],objective:"Audit task deadlines, lateness, urgency and their relationship to project delivery.",instructions:"Inspect due dates against the supplied analysis date, task status, priority, owner and linked project. Separate overdue active tasks from completed or cancelled tasks. Highlight deadline clusters and tasks that may affect a project milestone. Never invent a due date or assume a task is late when no due date exists."};
export const taskDeadlineAgent={...definition,version:"1.0.0",async execute(records,context){
 const deterministic=analyseOperations(records,context.now).filter(x=>x.category==="overdue_work");
 const model=await runModelAgent(context.ai,definition,records);
 return{findings:[...deterministic,...model.findings],metrics:{tasks_examined:(records.tasks||[]).length,reasoning_mode:model.mode,model_findings:model.findings.length}};
}};
