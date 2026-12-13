import { runModelAgent } from "../model-agent.js";
import { ACTIVE_PROJECTS, ACTIVE_TASKS, elapsedDays, makeFinding } from "./primitives.js";
const definition={id:"project-risk-agent",version:"1.2.0",domain:"delivery-and-workload-risk",input_types:["projects","tasks","clients"],categories:["project_risk","project_drift","delivery_risk","milestone_dependency"],objective:"Identify project delivery risks and dependencies before they become missed commitments.",instructions:"Inspect project status, due dates, update recency, linked tasks, blocked work, ownership and client context. Identify overdue milestones, stale project state, blocked dependencies and mismatches between project status and task state. Do not invent deadlines, contractual promises or delivery impact."};
export const deliveryRiskAgent={...definition,async execute(records,context){
 const findings=[];
 for(const p of records.projects||[]){
  if(!ACTIVE_PROJECTS.has(p.status))continue;
  const age=elapsedDays(p.due_at,context.now),remaining=p.due_at?Math.ceil((Date.parse(p.due_at)-Date.parse(context.now))/86400000):null;
  const tasks=(records.tasks||[]).filter(t=>t.project_id===p.id&&ACTIVE_TASKS.has(t.status));
  const blocked=tasks.filter(t=>t.status==="blocked");
  if(p.due_at&&age!==null&&remaining!==null&&remaining<0){
   const evidence=[{entity_type:"project",entity_id:p.id,field:"due_at",value:p.due_at},{entity_type:"project",entity_id:p.id,field:"status",value:p.status}];
   if(blocked[0])evidence.push({entity_type:"task",entity_id:blocked[0].id,field:"status",value:blocked[0].status});
   findings.push(makeFinding("project_risk","project",p,"Project delivery is past its recorded date: "+p.name,"The project remains "+p.status+" although its recorded due date passed "+age+" days ago."+(blocked.length?" "+blocked.length+" linked task(s) are also blocked.":""),"Review the delivery position, resolve the highest-impact dependency and agree a revised milestone with the client where needed.",Math.min(98,76+Math.min(age,15)+(blocked.length?8:0)),evidence));
  }else if(blocked.length){
   findings.push(makeFinding("project_drift","project",p,"Project has blocked delivery work: "+p.name,blocked.length+" active task(s) linked to this project are blocked. The project record is still marked "+p.status+".","Identify the dependency preventing progress, assign a resolver and update the delivery plan.",Math.min(90,58+blocked.length*7),[{entity_type:"project",entity_id:p.id,field:"status",value:p.status},...blocked.slice(0,4).map(t=>({entity_type:"task",entity_id:t.id,field:"status",value:t.status}))]));
  }
 }
 const model=await runModelAgent(context.ai,definition,records,context.assignedTask);
 return{findings:[...findings,...model.findings],metrics:{projects_examined:(records.projects||[]).length,projects_at_risk:findings.length,reasoning_mode:model.mode,model_findings:model.findings.length}};
}};