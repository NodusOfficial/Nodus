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
const countInputs=(records,types)=>Object.fromEntries(types.map(type=>[type,Array.isArray(records[type])?records[type].length:0]));
const snapshot=(records,types)=>JSON.stringify({collections:Object.fromEntries(types.map(type=>[type,records[type]||[]])),business_profile:records.memory||{}});
async function hash(value){
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));
 return[...new Uint8Array(digest)].map(byte=>byte.toString(16).padStart(2,"0")).join("");
}
async function assignTask(agent,records,now){
 const taskId=crypto.randomUUID(),inputTypes=agent.input_types||[],allowedCategories=agent.categories||[];
 const inputSnapshot=snapshot(records,inputTypes);
 return{task_id:taskId,assigned_by:"central-supervisory-intelligence",assigned_to:agent.id,objective:agent.objective,
  micro_task:agent.objective,
  input_types:inputTypes,shared_context:["business_profile"],allowed_categories:allowedCategories,input_record_counts:countInputs(records,inputTypes),
  input_snapshot_hash:await hash(inputSnapshot),assigned_at:now,
  acceptance_criteria:["Agent execution completed without exception","Output categories belong to the assigned specialist contract","Every finding cites one or more current source fields","Independent evidence verification completed for every finding","Central challenge/review completed before publication"]};
}
function validateTaskOutput(agent,result){
 const findings=Array.isArray(result?.findings)?result.findings:null;
 if(!findings)return{passed:false,reason:"Agent did not return a findings array."};
 const allowed=new Set(agent.categories||[]),inputScope=new Set(agent.input_types||[]);
 for(const item of findings){
  if(!item||!allowed.has(item.category))return{passed:false,reason:"Finding category is outside the specialist's assigned contract."};
  if(!inputScope.has(SOURCE_COLLECTION[item.source_type]))return{passed:false,reason:"Finding source type is outside the specialist's assigned input scope."};
  if(!Array.isArray(item.evidence)||item.evidence.length===0)return{passed:false,reason:"Finding has no source evidence."};
  if(item.evidence.some(e=>!inputScope.has(SOURCE_COLLECTION[e.entity_type])))return{passed:false,reason:"Evidence references a source outside the specialist's assigned input scope."};
  if(!item.fingerprint||!item.source_type||!item.source_id)return{passed:false,reason:"Finding is missing its source identity."};
 }
 return{passed:true,reason:"Output matches the specialist's declared task contract."};
}
const SOURCE_COLLECTION={client:"clients",project:"projects",task:"tasks",opportunity:"opportunities",interaction:"interactions",document:"documents"};
const fallbackOrder=items=>[...items].sort((a,b)=>Number(b.priority_score||0)-Number(a.priority_score||0)||String(a.title).localeCompare(String(b.title)));

export async function orchestrateBusinessIntelligence(records={},now=new Date().toISOString(),ai=null){
 const startedAt=new Date().toISOString();
 const assignments=await Promise.all(AGENTS.map(async agent=>({agent,task:await assignTask(agent,records,now)})));
 const executions=await Promise.all(assignments.map(async({agent,task})=>{
  const startedAtAgent=new Date().toISOString(),started=Date.now();
  try{
   const scopedRecords={analysis_date:now,memory:records.memory||{},feedback:records.feedback||[]};
   for(const type of task.input_types)scopedRecords[type]=records[type]||[];
   const result=await agent.execute(scopedRecords,{now,ai,workspaceContext:records.memory||null,assignedTask:task});
   const contract=validateTaskOutput(agent,result);
   const findings=result.findings||[];
   return{agent_id:agent.id,version:agent.version,domain:agent.domain,status:contract.passed?"completed":"failed",
    duration_ms:Date.now()-started,findings,metrics:result.metrics||{},task:{...task,started_at:startedAtAgent,completed_at:new Date().toISOString(),
     execution_status:contract.passed?"completed":"failed",execution_reason:contract.reason,findings_generated:findings.length,
     output_snapshot_hash:await hash(JSON.stringify(findings)),output_categories:[...new Set(findings.map(x=>x.category))],
     checks:{execution_attempted:true,agent_ran:true,task_contract:contract.passed,evidence_attached:findings.every(x=>Array.isArray(x.evidence)&&x.evidence.length>0),independent_verification:"pending",cross_check:"pending",publishable:false}}};
  }catch(error){
   return{agent_id:agent.id,version:agent.version,domain:agent.domain,status:"failed",duration_ms:Date.now()-started,findings:[],metrics:{},
    error:String(error?.message||"Agent execution failed").slice(0,240),
    task:{...task,started_at:startedAtAgent,completed_at:new Date().toISOString(),execution_status:"failed",
     execution_reason:"Agent execution threw an exception.",findings_generated:0,output_snapshot_hash:await hash("[]"),output_categories:[],
     checks:{execution_attempted:true,agent_ran:false,task_contract:false,evidence_attached:false,independent_verification:"not-run",cross_check:"not-run",publishable:false}}};
  }
 }));
 const allFindings=executions.filter(x=>x.status==="completed").flatMap(x=>x.findings);
 const unique=new Map();
 for(const item of allFindings){if(!item?.fingerprint)continue;const previous=unique.get(item.fingerprint);if(!previous||Number(item.priority_score)>Number(previous.priority_score))unique.set(item.fingerprint,item);}
 const verification=await verificationAgent.execute([...unique.values()],records);
 const verified=verification.verified.map(x=>{
  const evidence=x.finding.evidence||[];
  return{...x.finding,verification:{status:"verified",method:"exact-source-field-match",reason:x.verification.reason},
   evidence_confidence:{level:evidence.length>=2?"strong":"limited",basis:evidence.length+" exact source field(s) matched current workspace records; this is evidence coverage, not a probability of business outcome."}};
 });
 const supervision=await superviseFindings(ai,verified,records.feedback||[]);
 const verifiedIds=new Set(verification.verified.map(x=>x.finding.fingerprint));
 const rejectedIds=new Set(verification.rejected.map(x=>x.finding.fingerprint));
 const supervisionComplete=supervision.reviewed===verified.length||supervision.mode!=="model-supervised"&&supervision.ranking_complete;
 const specialistExecutions=executions.map(execution=>{
  const {findings,...meta}=execution;
  const own=meta.task?findings:[];
  const ownVerified=own.filter(x=>verifiedIds.has(x.fingerprint)).length;
  const ownRejected=own.filter(x=>rejectedIds.has(x.fingerprint)).length;
  const task={...meta.task,findings_verified:ownVerified,findings_rejected:ownRejected,
   checks:{...meta.task.checks,independent_verification:ownVerified+ownRejected===own.length?"completed":"failed",
    cross_check:supervisionComplete?"completed":"failed",
    publishable:meta.status==="completed"&&ownVerified+ownRejected===own.length&&supervisionComplete}};
  return{...meta,task,findings_generated:findings.length};
 });
 const verificationExecution={agent_id:"evidence-verification",version:"1.1.0",domain:"independent-evidence-validation",status:"completed",duration_ms:0,findings_generated:verification.verified.length+verification.rejected.length,
  metrics:{verified:verification.verified.length,rejected:verification.rejected.length,method:"exact-source-field-match",checked_all_candidates:verification.verified.length+verification.rejected.length===unique.size}};
 const supervisorExecution={agent_id:"central-supervisory-intelligence",version:"1.1.0",domain:"challenge-and-prioritisation",status:supervisionComplete?"completed":"failed",duration_ms:0,findings_generated:supervision.findings.length,
  metrics:{method:supervision.mode,reviewed:supervision.reviewed,rejected:supervision.rejected,ranking_complete:supervision.ranking_complete,challenge_complete:supervisionComplete}};
 const failedTasks=specialistExecutions.filter(x=>!x.task.checks.publishable).length;
 const deliveryStatus=failedTasks===0&&supervisionComplete?"approved":"held";
 const gatedSpecialists=deliveryStatus==="approved"?specialistExecutions:specialistExecutions.map(x=>({...x,task:{...x.task,
  checks:{...x.task.checks,publishable:false,delivery_gate:"held"},
  delivery_gate_reason:"The cycle is withheld until every assigned specialist task and the central cross-check pass."}}));
 const totalExecutions=[...gatedSpecialists,verificationExecution,supervisorExecution];
 return{orchestration_id:crypto.randomUUID(),started_at:startedAt,completed_at:new Date().toISOString(),
  status:executions.some(x=>x.status==="failed")||!supervisionComplete?"partial":"completed",
  delivery_status:deliveryStatus,
  agents_total:AGENTS.length+2,agents_completed:executions.filter(x=>x.status==="completed").length+(verificationExecution.status==="completed"?1:0)+(supervisorExecution.status==="completed"?1:0),
  agents_failed:executions.filter(x=>x.status==="failed").length+(verificationExecution.status==="failed"?1:0)+(supervisorExecution.status==="failed"?1:0),candidates_generated:allFindings.length,
  duplicates_resolved:allFindings.length-unique.size,findings_verified:verification.verified.length,
  findings_rejected:verification.rejected.length+supervision.rejected,verification_rejections:verification.rejected.map(x=>({fingerprint:x.finding.fingerprint,reason:x.verification.reason})),
  tasks_assigned:AGENTS.length,tasks_completed:gatedSpecialists.filter(x=>x.task.checks.publishable).length,tasks_held:gatedSpecialists.filter(x=>!x.task.checks.publishable).length,
  executions:totalExecutions,supervision:{method:supervision.mode,reviewed:supervision.reviewed,rejected:supervision.rejected,ranking_complete:supervision.ranking_complete,
   challenge_complete:supervisionComplete,rejected_findings:supervision.rejected_findings||[]},
  findings:deliveryStatus==="approved"?supervision.findings:[]
 };
}
