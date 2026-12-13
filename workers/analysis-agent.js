import {buildVerifiedRecommendations} from "../engine/intelligence.js";
import {persistRecommendations} from "../engine/recommendation-store.js";
const MAX_WORKSPACES=50,makeId=()=>crypto.randomUUID();
async function rows(db,table,workspaceId){const r=await db.prepare("SELECT * FROM "+table+" WHERE workspace_id=?").bind(workspaceId).all();return r.results||[];}
export async function analyseWorkspace(db,workspaceId,now=new Date().toISOString()){
 const [clients,projects,tasks,opportunities]=await Promise.all([rows(db,"nodus_clients",workspaceId),rows(db,"nodus_projects",workspaceId),rows(db,"nodus_tasks",workspaceId),rows(db,"nodus_opportunities",workspaceId)]);
 const findings=buildVerifiedRecommendations({clients,projects,tasks,opportunities},now),persistence=await persistRecommendations(db,workspaceId,findings,now),count=clients.length+projects.length+tasks.length+opportunities.length;
 await db.prepare("INSERT INTO nodus_analysis_runs(id,workspace_id,status,records_analysed,findings_refreshed,error_message,started_at,completed_at) VALUES(?,?,'completed',?,?,'',?,?)").bind(makeId(),workspaceId,count,persistence.refreshed,now,new Date().toISOString()).run();
 return{recordsAnalysed:count,findingsRefreshed:persistence.refreshed,staleClosed:persistence.staleClosed};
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
