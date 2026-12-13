import { orchestrateBusinessIntelligence } from "../engine/orchestrator.js";
import { persistRecommendations } from "../engine/recommendation-store.js";
import { verifyFinding } from "../engine/intelligence.js";

const MAX_WORKSPACES=50;
const DAILY_INTERVAL=24*60*60*1000;
const makeId=()=>crypto.randomUUID();
const TABLES={clients:"nodus_clients",projects:"nodus_projects",tasks:"nodus_tasks",opportunities:"nodus_opportunities",interactions:"nodus_interactions",documents:"nodus_documents"};

async function rows(db,table,workspaceId){
 const result=await db.prepare("SELECT * FROM "+table+" WHERE workspace_id=? ORDER BY updated_at DESC").bind(workspaceId).all();
 return result.results||[];
}
async function loadRecords(db,workspaceId){
 const [clients,projects,tasks,opportunities,interactions,documents,memory,feedback]=await Promise.all([
  ...Object.entries(TABLES).map(([key,table])=>rows(db,table,workspaceId)),
  db.prepare("SELECT * FROM customer_business_profiles WHERE workspace_id=?").bind(workspaceId).first(),
  db.prepare("SELECT category,feedback_type,created_at FROM nodus_recommendation_feedback WHERE workspace_id=? ORDER BY created_at DESC LIMIT 50").bind(workspaceId).all()
 ]);
 return{clients,projects,tasks,opportunities,interactions,documents,memory:memory||{},feedback:feedback.results||[]};
}

export async function analyseWorkspace(db,workspaceId,ai,now=new Date().toISOString()){
 const startedAt=now;
 const records=await loadRecords(db,workspaceId);
 const orchestration=await orchestrateBusinessIntelligence(records,now,ai);
 const freshCollections=await Promise.all(Object.entries(TABLES).map(async([key,table])=>[key,await rows(db,table,workspaceId)]));
 const freshRecords=Object.fromEntries(freshCollections);
 const stale=orchestration.findings.filter(finding=>!verifyFinding(finding,freshRecords).verified);
 orchestration.final_source_recheck={status:stale.length?"failed":"completed",checked:orchestration.findings.length,rejected:stale.length,method:"independent-recheck-against-current-database-records"};
 if(stale.length){
  orchestration.delivery_status="held";
  orchestration.status="partial";
  orchestration.findings=[];
  orchestration.tasks_completed=0;
  orchestration.tasks_held=orchestration.tasks_assigned;
  for(const execution of orchestration.executions.filter(item=>item.task)){
   execution.task.checks.final_source_recheck="failed";
   execution.task.checks.cross_check="failed";
   execution.task.checks.publishable=false;
   execution.task.delivery_gate_reason="Final database recheck found changed source evidence. Findings from this cycle are withheld.";
  }
 }
 const approved=orchestration.delivery_status==="approved"&&stale.length===0;
 const persistence=approved?await persistRecommendations(db,workspaceId,orchestration.findings,now):{refreshed:0,staleClosed:0};
 const completedAt=new Date().toISOString();
 await db.prepare("INSERT INTO nodus_orchestration_runs(id,workspace_id,status,agents_total,agents_completed,agents_failed,candidates_generated,findings_verified,findings_rejected,execution_json,started_at,completed_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
  .bind(orchestration.orchestration_id,workspaceId,orchestration.status,orchestration.agents_total,orchestration.agents_completed,orchestration.agents_failed,orchestration.candidates_generated,orchestration.findings_verified,orchestration.findings_rejected,JSON.stringify(orchestration.executions),startedAt,completedAt).run();
 for(const execution of orchestration.executions){
  await db.prepare("INSERT INTO nodus_agent_runs(id,orchestration_id,workspace_id,agent_id,agent_version,domain,status,duration_ms,findings_generated,metrics_json,error_message,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
   .bind(makeId(),orchestration.orchestration_id,workspaceId,execution.agent_id,execution.version,execution.domain,execution.status,execution.duration_ms,execution.findings_generated,JSON.stringify(execution.metrics||{}),execution.error||"",completedAt).run();
 }
 for(const execution of orchestration.executions.filter(item=>item.task)){
  const task=execution.task,checks=task.checks||{};
  await db.prepare("INSERT INTO nodus_agent_tasks(id,orchestration_id,workspace_id,agent_id,agent_version,objective,input_types_json,input_counts_json,input_snapshot_hash,output_snapshot_hash,execution_status,verification_status,cross_check_status,delivery_status,findings_generated,findings_verified,findings_rejected,execution_json,assigned_at,started_at,completed_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
   .bind(task.task_id,orchestration.orchestration_id,workspaceId,execution.agent_id,execution.version,task.objective,JSON.stringify(task.input_types||[]),JSON.stringify(task.input_record_counts||{}),task.input_snapshot_hash,task.output_snapshot_hash,task.execution_status,
    checks.independent_verification||"not-run",checks.cross_check||"not-run",checks.publishable?"approved":"held",task.findings_generated||0,task.findings_verified||0,task.findings_rejected||0,JSON.stringify(task),task.assigned_at,task.started_at,task.completed_at).run();
 }
 const recordCount=Object.keys(TABLES).reduce((sum,key)=>sum+(records[key]?.length||0),0);
 await db.prepare("INSERT INTO nodus_analysis_runs(id,workspace_id,status,records_analysed,findings_refreshed,error_message,started_at,completed_at) VALUES(?,?,?,?,?,?,?,?)")
  .bind(makeId(),workspaceId,approved?"completed":"failed",recordCount,persistence.refreshed,approved?"": "Delivery gate held; no findings were published.",startedAt,completedAt).run();
 return{recordsAnalysed:recordCount,findingsRefreshed:persistence.refreshed,staleClosed:persistence.staleClosed,deliveryStatus:approved?"approved":"held",orchestration};
}

async function processWorkspaces(env){
 if(!env.LEADS_DB)throw Error("LEADS_DB binding is missing.");
 const db=env.LEADS_DB,now=new Date().toISOString(),cutoff=new Date(Date.now()-DAILY_INTERVAL).toISOString();
 const due=await db.prepare("SELECT w.id FROM customer_workspaces w JOIN customer_accounts a ON a.id=w.account_id LEFT JOIN (SELECT workspace_id,MAX(completed_at) AS last_attempt FROM nodus_analysis_runs GROUP BY workspace_id) r ON r.workspace_id=w.id WHERE w.status='active' AND EXISTS (SELECT 1 FROM customer_entitlements e WHERE lower(e.customer_email)=lower(a.email) AND e.entitlement='nodus_workspace' AND e.status='active' AND e.starts_at<=? AND (e.ends_at='' OR e.ends_at>?)) AND (r.last_attempt IS NULL OR r.last_attempt<?) ORDER BY COALESCE(r.last_attempt,'') ASC,w.created_at ASC LIMIT ?")
  .bind(now,now,cutoff,MAX_WORKSPACES).all();
 for(const workspace of due.results||[]){
  const started=new Date().toISOString();
  try{await analyseWorkspace(db,workspace.id,env.AI,started);}
  catch(error){
   await db.prepare("INSERT INTO nodus_analysis_runs(id,workspace_id,status,records_analysed,findings_refreshed,error_message,started_at,completed_at) VALUES(?,?,'failed',0,0,?,?,?)")
    .bind(makeId(),workspace.id,String(error?.message||"Scheduled analysis failed").slice(0,500),started,new Date().toISOString()).run();
  }
 }
}
export default{
 async scheduled(_event,env,context){context.waitUntil(processWorkspaces(env));},
 async fetch(request,env){
  if(new URL(request.url).pathname==="/health"&&request.method==="GET"){const ready=!!env.LEADS_DB&&!!env.AI;return Response.json({ok:ready,service:"nodus-analysis-agent",database:!!env.LEADS_DB,workers_ai:!!env.AI,interval_hours:24},{status:ready?200:503});}
  return new Response("Not found",{status:404});
 }
};
