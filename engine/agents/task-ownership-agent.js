import { runModelAgent } from "../model-agent.js";
import { ACTIVE_TASKS, makeFinding } from "./primitives.js";
const definition={id:"task-ownership-agent",version:"1.2.0",domain:"delivery-and-workload-risk",input_types:["tasks","projects","clients"],categories:["task_ownership_gap","ownership_gap","unassigned_work"],objective:"Find active work without clear accountability and identify ownership ambiguity.",instructions:"Inspect active tasks for missing owners, unclear responsibility, blocked tasks without an accountable resolver and projects with no visible delivery owner. Do not assign a person or infer responsibility. Recommend an explicit ownership decision."};
export const taskOwnershipAgent={...definition,async execute(records,context){
 const findings=[];
 for(const t of records.tasks||[]){
  if(!ACTIVE_TASKS.has(t.status)||String(t.owner_name||"").trim())continue;
  const urgency=t.priority==="urgent"?84:t.priority==="high"?76:t.priority==="low"?54:64;
  findings.push(makeFinding("task_ownership_gap","task",t,"Active task has no accountable owner: "+t.title,"The task is "+t.status+" but no owner is recorded."+(t.status==="blocked"?" It is also blocked, so the next resolver is unclear.":""),"Assign one accountable owner and confirm the next milestone or blocker-removal action.",urgency,[{entity_type:"task",entity_id:t.id,field:"owner_name",value:t.owner_name||""},{entity_type:"task",entity_id:t.id,field:"status",value:t.status}]));
 }
 const model=await runModelAgent(context.ai,definition,records,context.assignedTask);
 return{findings:[...findings,...model.findings],metrics:{active_tasks:(records.tasks||[]).filter(t=>ACTIVE_TASKS.has(t.status)).length,ownership_gaps:findings.length,reasoning_mode:model.mode,model_findings:model.findings.length}};
}};