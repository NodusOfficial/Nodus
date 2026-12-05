import { isAdmin, json } from "../../_lib/admin.js";
const priorities=new Set(["low","normal","high","urgent"]);
const statuses=new Set(["open","in_progress","waiting","done","cancelled"]);
export async function onRequestGet({request,env}){
 if(!isAdmin(request,env))return json({error:"Unauthorized"},401);
 const db=env.LEADS_DB||env.NODUS_DB;if(!db)return json({error:"Database is not configured"},503);
 try{const r=await db.prepare("SELECT id,lead_id,title,description,priority,status,due_at,requires_approval,created_by,created_at,updated_at FROM agent_tasks ORDER BY CASE priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END,CASE WHEN due_at='' THEN 1 ELSE 0 END,due_at LIMIT 200").all();return json({tasks:r.results||[]})}catch{return json({error:"Task schema is not ready."},503)}
}
export async function onRequestPost({request,env}){
 if(!isAdmin(request,env))return json({error:"Unauthorized"},401);
 const db=env.LEADS_DB||env.NODUS_DB;if(!db)return json({error:"Database is not configured"},503);
 let b;try{b=await request.json()}catch{return json({error:"Invalid JSON"},400)}
 const title=String(b.title||"").trim(),description=String(b.description||"").trim(),priority=String(b.priority||"normal"),due=String(b.due_at||"");
 if(!title||title.length>180||description.length>3000||!priorities.has(priority))return json({error:"Valid title, description and priority are required."},400);
 if(due&&(!/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(due)||Number.isNaN(Date.parse(due))))return json({error:"Invalid due date."},400);
 const id=crypto.randomUUID(),now=new Date().toISOString();
 try{await db.prepare("INSERT INTO agent_tasks (id,title,description,priority,status,due_at,requires_approval,created_by,created_at,updated_at) VALUES (?,?,?,?,'open',?,0,'founder',?,?)").bind(id,title,description,priority,due,now,now).run();return json({ok:true,task:{id,title,description,priority,status:"open",due_at:due,created_at:now}},201)}catch{return json({error:"Task could not be saved."},503)}
}
export async function onRequestPatch({request,env}){
 if(!isAdmin(request,env))return json({error:"Unauthorized"},401);
 const db=env.LEADS_DB||env.NODUS_DB;if(!db)return json({error:"Database is not configured"},503);
 let b;try{b=await request.json()}catch{return json({error:"Invalid JSON"},400)}
 const id=String(b.id||""),status=String(b.status||"");
 if(!id||id.length>80||!statuses.has(status))return json({error:"Valid task id and status are required."},400);
 try{const r=await db.prepare("UPDATE agent_tasks SET status=?,updated_at=? WHERE id=?").bind(status,new Date().toISOString(),id).run();if(!r.meta?.changes)return json({error:"Task not found."},404);return json({ok:true,id,status})}catch{return json({error:"Task update failed."},503)}
}
