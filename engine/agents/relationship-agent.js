import { runModelAgent } from "../model-agent.js";
import { elapsedDays, makeFinding } from "./primitives.js";
const definition={id:"client-engagement-agent",version:"1.2.0",domain:"client-relationships",input_types:["clients","projects","tasks","opportunities"],categories:["client_attention","relationship_change"],objective:"Assess client relationship continuity and account attention using linked operational records.",instructions:"Inspect last-contact dates, account status, active work, open tasks, open opportunities and available client notes. Distinguish a quiet but healthy account from an account with concrete neglect signals. Explain which records support concern. Never infer sentiment, churn probability or customer dissatisfaction from silence alone."};
export const relationshipAgent={...definition,async execute(records,context){
 const findings=[];
 for(const c of records.clients||[]){
  if(!["active","prospect"].includes(c.status))continue;
  const age=elapsedDays(c.last_contacted_at,context.now);
  if(age===null||age<21)continue;
  const projects=(records.projects||[]).filter(p=>p.client_id===c.id&&["planned","active","blocked"].includes(p.status));
  const tasks=(records.tasks||[]).filter(t=>t.client_id===c.id&&["open","in_progress","blocked"].includes(t.status));
  const opps=(records.opportunities||[]).filter(o=>o.client_id===c.id&&["new","qualified","proposal","negotiation"].includes(o.stage));
  const activeWork=projects.length+tasks.length+opps.length;
  findings.push(makeFinding("client_attention","client",c,"Client relationship needs review: "+(c.company||c.name),"No client contact is recorded for "+age+" days."+(activeWork?" The account also has "+projects.length+" active project(s), "+tasks.length+" open task(s) and "+opps.length+" active opportunity/opportunities.":" No linked active work is currently recorded.") ,"Review the account context and decide whether a timely check-in or internal account review is warranted.",Math.min(90,48+Math.min(age-21,24)+(activeWork?12:0)),[{entity_type:"client",entity_id:c.id,field:"last_contacted_at",value:c.last_contacted_at},{entity_type:"client",entity_id:c.id,field:"status",value:c.status}]));
 }
 const model=await runModelAgent(context.ai,definition,records,context.assignedTask);
 return{findings:[...findings,...model.findings],metrics:{clients_examined:(records.clients||[]).length,relationships_to_review:findings.length,reasoning_mode:model.mode,model_findings:model.findings.length}};
}};