import { runModelAgent } from "../model-agent.js";
const ACTIVE=new Set(["open","in_progress","blocked"]);
const definition={id:"task-ownership-agent",domain:"delivery-and-workload-risk",categories:["ownership_gap","unassigned_work"]};
export const taskOwnershipAgent={...definition,version:"1.0.0",async execute(records,context){
 const tasks=(records.tasks||[]).filter(x=>ACTIVE.has(x.status)&&!String(x.owner_name||"").trim());
 const deterministic=tasks.map(task=>({fingerprint:"task_ownership_gap:task:"+task.id,category:"task_ownership_gap",source_type:"task",source_id:task.id,title:"Active task has no assigned owner: "+task.title,rationale:"The task is active, but no accountable owner is recorded.",next_action:"Assign one accountable owner and confirm the next milestone.",priority_score:task.priority==="urgent"?82:task.priority==="high"?72:58,evidence:[{entity_type:"task",entity_id:task.id,field:"owner_name",value:task.owner_name||""},{entity_type:"task",entity_id:task.id,field:"status",value:task.status}]}));
 const model=await runModelAgent(context.ai,definition,records);
 return{findings:[...deterministic,...model.findings],metrics:{unassigned_active_tasks:tasks.length,reasoning_mode:model.mode,model_findings:model.findings.length}};
}};
