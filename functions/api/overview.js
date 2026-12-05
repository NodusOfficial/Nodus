import { isAdmin, json } from "../_lib/admin.js";
export async function onRequestGet({request,env}){
 if(!isAdmin(request,env))return json({error:"Unauthorized"},401);
 const db=env.LEADS_DB||env.NODUS_DB;if(!db)return json({error:"Database is not configured"},503);
 try{
  const [leads,tasks,approvals,sources,runs]=await Promise.all([
   db.prepare("SELECT COUNT(*) AS total,SUM(CASE WHEN status NOT IN ('won','lost') THEN 1 ELSE 0 END) AS open FROM leads").first(),
   db.prepare("SELECT COUNT(*) AS total,SUM(CASE WHEN status IN ('open','in_progress','waiting') THEN 1 ELSE 0 END) AS active FROM agent_tasks").first(),
   db.prepare("SELECT COUNT(*) AS total,SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END) AS pending FROM approval_requests").first(),
   db.prepare("SELECT COUNT(*) AS total,COALESCE(SUM(row_count),0) AS rows FROM data_sources WHERE status='ready'").first(),
   db.prepare("SELECT COUNT(*) AS total,SUM(CASE WHEN status='waiting_approval' THEN 1 ELSE 0 END) AS awaiting_approval FROM agent_runs").first()
  ]);
  return json({generated_at:new Date().toISOString(),leads,tasks,approvals,data_sources:sources,agent_runs:runs});
 }catch{return json({error:"Operations schema is not ready. Apply migrations 0004 and 0005."},503)}
}
