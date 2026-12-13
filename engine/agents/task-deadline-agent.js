import { runModelAgent } from "../model-agent.js";
import { ACTIVE_TASKS, daysUntil, elapsedDays, makeFinding } from "./primitives.js";
const definition={id:"task-deadline-agent",version:"1.2.0",domain:"delivery-and-workload-risk",input_types:["tasks","projects","clients"],categories:["overdue_work","task_deadline_risk","overdue_work_signal"],objective:"Audit task deadlines, lateness, urgency and their relationship to project delivery.",instructions:"Inspect due dates against the supplied analysis date, task status, priority, owner and linked project. Separate overdue active tasks from completed or cancelled tasks. Highlight deadline clusters and tasks that may affect a project milestone. Never invent a due date or assume a task is late when no due date exists."};
export const taskDeadlineAgent={...definition,async execute(records,context){
 const findings=[];
 for(const t of records.tasks||[]){
  if(!ACTIVE_TASKS.has(t.status)||!t.due_at)continue;
  const late=elapsedDays(t.due_at,context.now),remaining=daysUntil(t.due_at,context.now);
  if(late===null||remaining===null||remaining>3)continue;
  const overdue=remaining<0;
  const project=(records.projects||[]).find(p=>p.id===t.project_id);
  const severity=t.priority==="urgent"?12:t.priority==="high"?8:0;
  findings.push(makeFinding(overdue?"overdue_work":"task_deadline_risk","task",t,overdue?"Task is overdue: "+t.title:"Task deadline is approaching: "+t.title,overdue?"The task remains "+t.status+" and its recorded due date passed "+late+" day(s) ago.":"The task remains "+t.status+" and is due in "+remaining+" day(s)."+(project?" It is linked to project "+project.name+".":""),"Confirm the owner and current status; agree the next action or revised date before this deadline affects delivery.",Math.min(98,(overdue?68+Math.min(late*2,20):58+(3-remaining)*4)+severity),[{entity_type:"task",entity_id:t.id,field:"due_at",value:t.due_at},{entity_type:"task",entity_id:t.id,field:"status",value:t.status}]));
 }
 const model=await runModelAgent(context.ai,definition,records,context.assignedTask);
 return{findings:[...findings,...model.findings],metrics:{tasks_examined:(records.tasks||[]).length,deadline_signals:findings.length,reasoning_mode:model.mode,model_findings:model.findings.length}};
}};