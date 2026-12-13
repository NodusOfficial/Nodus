import { opportunityAgent } from "./agents/opportunity-agent.js";
import { relationshipAgent } from "./agents/relationship-agent.js";
import { opportunityNextStepAgent } from "./agents/opportunity-next-step-agent.js";
import { taskDeadlineAgent } from "./agents/task-deadline-agent.js";
import { taskOwnershipAgent } from "./agents/task-ownership-agent.js";
import { pipelineQualityAgent } from "./agents/pipeline-quality-agent.js";
import { deliveryRiskAgent } from "./agents/delivery-risk-agent.js";
import { portfolioAgent } from "./agents/portfolio-agent.js";
import { knowledgeAgent } from "./agents/knowledge-agent.js";
import { verificationAgent } from "./agents/verification-agent.js";
import { superviseFindings } from "./supervisor.js";

const AGENTS=[opportunityAgent,opportunityNextStepAgent,relationshipAgent,deliveryRiskAgent,taskDeadlineAgent,taskOwnershipAgent,pipelineQualityAgent,portfolioAgent,knowledgeAgent];

export async function orchestrateBusinessIntelligence(records={},now=new Date().toISOString(),ai=null){
 const startedAt=new Date().toISOString();
 const context={now,ai,workspaceContext:records.memory||null};
 const executions=await Promise.all(AGENTS.map(async agent=>{
  const started=Date.now();
  try{
   const result=await agent.execute({...records,analysis_date:now},context);
   return{agent_id:agent.id,version:agent.version,domain:agent.domain,status:"completed",duration_ms:Date.now()-started,findings:result.findings||[],metrics:result.metrics||{}};
  }catch(error){
   return{agent_id:agent.id,version:agent.version,domain:agent.domain,status:"failed",duration_ms:Date.now()-started,findings:[],metrics:{},error:String(error?.message||"Agent execution failed").slice(0,240)};
  }
 }));
 const allFindings=executions.flatMap(x=>x.findings);
 const unique=new Map();
 for(const item of allFindings){
  if(!item?.fingerprint)continue;
  const previous=unique.get(item.fingerprint);
  if(!previous||Number(item.priority_score)>Number(previous.priority_score))unique.set(item.fingerprint,item);
 }
 const verification=await verificationAgent.execute([...unique.values()],records);
 const verified=verification.verified.map(x=>{
  const evidence=x.finding.evidence||[];
  return{...x.finding,verification:{status:"verified",method:"exact-source-field-match",reason:x.verification.reason},
   evidence_confidence:{level:evidence.length>=2?"strong":"limited",basis:evidence.length+" exact source field(s) matched current workspace records; this is evidence coverage, not a probability of business outcome."}};
 });
 const supervision=await superviseFindings(ai,verified,records.feedback||[]);
 const specialistExecutions=executions.map(({findings,...meta})=>({...meta,findings_generated:findings.length}));
 const verificationExecution={agent_id:"evidence-verification",version:"1.1.0",domain:"independent-evidence-validation",status:"completed",duration_ms:0,findings_generated:verification.verified.length,metrics:{verified:verification.verified.length,rejected:verification.rejected.length,method:"exact-source-field-match"}};
 const supervisorExecution={agent_id:"central-supervisory-intelligence",version:"1.0.0",domain:"challenge-and-prioritisation",status:"completed",duration_ms:0,findings_generated:supervision.findings.length,metrics:{method:supervision.mode,reviewed:supervision.reviewed,rejected:supervision.rejected,ranking_complete:supervision.ranking_complete}};
 const totalExecutions=[...specialistExecutions,verificationExecution,supervisorExecution];
 return{
  orchestration_id:crypto.randomUUID(),started_at:startedAt,completed_at:new Date().toISOString(),
  status:executions.some(x=>x.status==="failed")?"partial":"completed",
  agents_total:AGENTS.length+2,agents_completed:executions.filter(x=>x.status==="completed").length+2,
  agents_failed:executions.filter(x=>x.status==="failed").length,
  candidates_generated:allFindings.length,duplicates_resolved:allFindings.length-unique.size,
  findings_verified:verification.verified.length,findings_rejected:verification.rejected.length+supervision.rejected,verification_rejections:verification.rejected.map(x=>({fingerprint:x.finding.fingerprint,reason:x.verification.reason})),
  executions:totalExecutions,supervision:{method:supervision.mode,reviewed:supervision.reviewed,rejected:supervision.rejected,ranking_complete:supervision.ranking_complete,rejected_findings:supervision.rejected_findings||[]},
  findings:supervision.findings
 };
}
