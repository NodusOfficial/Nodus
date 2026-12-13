import { runModelAgent } from "../model-agent.js";
const definition={id:"portfolio-pattern-agent",domain:"cross-record-patterns",categories:["portfolio_concentration","capacity_constraint"]};
export const portfolioAgent={...definition,version:"1.0.0",async execute(records,context){
 const blocked=(records.tasks||[]).filter(x=>x.status==="blocked");
 const activeProjects=(records.projects||[]).filter(x=>["planned","active","blocked"].includes(x.status));
 const findings=blocked.length>=2?[{fingerprint:"portfolio:blocked-work:workspace",category:"capacity_constraint",source_type:"task",source_id:blocked[0].id,title:"Multiple work items are blocked",rationale:blocked.length+" active tasks are marked blocked across "+activeProjects.length+" active projects. This may indicate a shared dependency or capacity constraint.",next_action:"Review blocked tasks together, identify shared dependencies and assign an owner to remove the highest-impact blocker.",priority_score:Math.min(88,58+blocked.length*5),evidence:blocked.slice(0,10).map(x=>({entity_type:"task",entity_id:x.id,field:"status",value:x.status}))}]:[];
 const model=await runModelAgent(context.ai,definition,records);
 return{findings:[...findings,...model.findings],metrics:{blocked_tasks:blocked.length,active_projects:activeProjects.length,reasoning_mode:model.mode,model_findings:model.findings.length}};
}};
