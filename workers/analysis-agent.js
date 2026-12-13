import {orchestrateBusinessIntelligence} from "../engine/orchestrator.js";
import {persistRecommendations} from "../engine/recommendation-store.js";
const MAX_WORKSPACES=50,makeId=()=>crypto.randomUUID();
async function rows(db,table,workspaceId){const r=await db.prepare("SELECT * FROM "+table+" WHERE workspace_id=?").bind(workspaceId).all();return r.results||[];}
export async function analyseWorkspace(db,workspaceId,now=new Date().toISOString()){
 const [clients,projects,tasks,opportunities,memory]=await Promise.all([rows(db,"nodus_clients",workspaceId),rows(db,"nodus_projects",workspaceId),rows(db,"nodus_tasks",workspaceId),rows(db,"nodus_opportunities",workspaceId),db.prepare("SELECT * FROM customer_business_profiles WHERE workspace_id=?").bind(workspaceId).first()]);
 const records={clients,projects,tasks,opportunities,memory:memory||{}},orchestration=await orchestrateBusinessIntelligence(records,now,env.AI),persistence=await persistRecommendations(db,workspaceId,orchestration.findings,now),count=clients.length+projects.length+tasks.length+opportunities.length,completed=new Date().toISOString();
 await db.prepare("INSERT INTO nodus_orchestration_runs(id,workspace_id,status,agents_total,agents_completed,agents_failed,candidates_generated,findings_verified,findings_rejected,execution_json,started_at,completed_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
  .bind(orchestration.orchestration_id,workspaceId,orchestration.status,orchestration.agents_total,orchestration.agents_completed,orchestration.agents_failed,orchestration.candidates_generated,orchestration.findings_verified,orchestration.findings_rejected,JSON.stringify(orchestration.executions),now,completed).run();
 for(const execution of orchestration.executions) await db.prepare("INSERT INTO nodus_agent_runs(id,orchestration_id,workspace_id,agent_id,agent_version,domain,status,duration_ms,findings_generated,metrics_json,error_message,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
  .bind(makeId(),orchestration.orchestration_id,workspaceId,execution.agent_id,execution.version,execution.domain,execution.status,execution.duration_ms,execution.findings_generated,JSON.stringify(execution.metrics||{}),execution.error||"",completed).run();
 await db.prepare("INSERT INTO nodus_analysis_runs(id,workspace_id,status,records_analysed,findings_refreshed,error_message,started_at,completed_at) VALUES(?,?,?,?,?,'',?,?)").bind(makeId(),workspaceId,count,persistence.refreshed,now,completed).run();
 return{recordsAnalysed:count,findingsRefreshed:persistence.refreshed,staleClosed:persistence.staleClosed,orchestration};
}
async function processWorkspaces(env){
 if(!env.LEADS_DB)throw Error("LEADS_DB binding is missing.");
 const db=env.LEADS_DB,now=new Date().toISOString();
 const due=await db.prepare("SELECT w.id FROM customer_workspaces w JOIN customer_accounts a ON a.id=w.account_id LEFT JOIN (SELECT workspace_id,MAX(completed_at) AS last_attempt FROM nodus_analysis_runs GROUP BY workspace_id) r ON r.workspace_id=w.id WHERE w.status='active' AND EXISTS (SELECT 1 FROM customer_entitlements e WHERE e.customer_email=a.email AND e.entitlement='nodus_workspace' AND e.status='active' AND e.starts_at<=? AND (e.ends_at='' OR e.ends_at>?)) ORDER BY COALESCE(r.last_attempt,'') ASC,w.created_at ASC LIMIT ?").bind(now,now,MAX_WORKSPACES).all();
 for(const workspace of due.results||[]){const started=new Date().toISOString();try{await analyseWorkspace(db,workspace.id,started);}catch(error){await db.prepare("INSERT INTO nodus_analysis_runs(id,workspace_id,status,records_analysed,findings_refreshed,error_message,started_at,completed_at) VALUES(?,?,'failed',0,0,?,?,?)").bind(makeId(),workspace.id,String(error?.message||"Analysis failed").slice(0,500),started,new Date().toISOString()).run();}}
}
export default{
 async scheduled(_event,env,context){context.waitUntil(processWorkspaces(env));},
 async fetch(request,env){if(new URL(request.url).pathname==="/health"&&request.method==="GET")return Response.json({ok:true,service:"nodus-analysis-agent",database:!!env.LEADS_DB});return new Response("Not found",{status:404});}
};
