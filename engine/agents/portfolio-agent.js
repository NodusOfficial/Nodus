import { runModelAgent } from "../model-agent.js";
import { ACTIVE_TASKS, makeFinding } from "./primitives.js";
const definition={id:"portfolio-pattern-agent",version:"1.2.0",domain:"cross-record-patterns",input_types:["clients","projects","tasks","opportunities"],categories:["portfolio_concentration","capacity_constraint"],objective:"Detect cross-entity patterns that individual record-level agents may miss.",instructions:"Compare blocked tasks across projects, repeated delays, concentration of work, unbalanced ownership and relationships between at-risk clients and delivery load. Only report a portfolio pattern when multiple independent records support it. State the scope and limits of the pattern; do not infer employee capacity without workload evidence."};
export const portfolioAgent={...definition,async execute(records,context){
 const findings=[];
 const groups=new Map();
 for(const t of records.tasks||[]){if(!ACTIVE_TASKS.has(t.status)||!t.project_id)continue;const group=groups.get(t.project_id)||[];group.push(t);groups.set(t.project_id,group);}
 for(const [projectId,tasks] of groups){
  const blocked=tasks.filter(t=>t.status==="blocked");
  if(blocked.length<2)continue;
  const project=(records.projects||[]).find(p=>p.id===projectId);
  const source=project||blocked[0];
  const evidence=blocked.slice(0,8).flatMap(t=>[{entity_type:"task",entity_id:t.id,field:"status",value:t.status},{entity_type:"task",entity_id:t.id,field:"project_id",value:t.project_id}]);
  if(project)evidence.push({entity_type:"project",entity_id:project.id,field:"status",value:project.status});
  findings.push(makeFinding("capacity_constraint",project?"project":"task",source,"Multiple blocked tasks share one project dependency",blocked.length+" active tasks are blocked within "+(project?.name||"the same project")+". This indicates a concentrated delivery constraint rather than isolated task delays.","Review the blocked tasks as one dependency group, identify the common cause and assign a resolver before adding more work to the project.",Math.min(92,64+blocked.length*6),evidence));
 }
 const model=await runModelAgent(context.ai,definition,records,context.assignedTask);
 return{findings:[...findings,...model.findings],metrics:{projects_examined:(records.projects||[]).length,blocked_dependency_groups:findings.length,reasoning_mode:model.mode,model_findings:model.findings.length}};
}};