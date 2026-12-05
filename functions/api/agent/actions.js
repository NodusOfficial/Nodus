import { isAdmin, json } from "../../_lib/admin.js";
const priorities=new Set(["low","normal","high","urgent"]);
const taskStatuses=new Set(["open","in_progress","waiting","done","cancelled"]);
export async function onRequestGet({request,env}){
 if(!isAdmin(request,env))return json({error:"Unauthorized"},401);
 const db=env.LEADS_DB||env.NODUS_DB;if(!db)return json({error:"Database is not configured"},503);
 try{const r=await db.prepare("SELECT id,action_type,payload_json,rationale,status,requested_by,decided_by,decision_note,created_at,decided_at,executed_at,execution_result FROM approval_requests ORDER BY created_at DESC LIMIT 100").all();return json({approvals:(r.results||[]).map(x=>({...x,payload:JSON.parse(x.payload_json)}))})}catch{return json({error:"Approval schema is not ready."},503)}
}
export async function onRequestPost({request,env}){
 if(!isAdmin(request,env))return json({error:"Unauthorized"},401);
 const db=env.LEADS_DB||env.NODUS_DB;if(!db)return json({error:"Database is not configured"},503);
 let b;try{b=await request.json()}catch{return json({error:"Invalid JSON"},400)}
 const type=String(b.action_type||""),rationale=String(b.rationale||"").trim();let p=b.payload;
 if(type==="create_task"){
  if(!p||typeof p!=="object")return json({error:"Task payload is required."},400);
  p={title:String(p.title||"").trim(),description:String(p.description||"").trim(),priority:String(p.priority||"normal"),due_at:String(p.due_at||"")};
  if(!p.title||p.title.length>180||p.description.length>3000||!priorities.has(p.priority))return json({error:"Invalid proposed task."},400);
 }else if(type==="update_task"){
  if(!p||typeof p!=="object")return json({error:"Task payload is required."},400);
  p={task_id:String(p.task_id||""),status:String(p.status||"")};
  if(!p.task_id||p.task_id.length>80||!taskStatuses.has(p.status))return json({error:"Invalid proposed task update."},400);
 }else return json({error:"Action type is not in the approved internal action registry."},400);
 if(rationale.length>1500)return json({error:"Rationale exceeds 1,500 characters."},400);
 const id=crypto.randomUUID(),now=new Date().toISOString();
 try{await db.batch([
  db.prepare("INSERT INTO approval_requests (id,action_type,payload_json,rationale,status,requested_by,created_at) VALUES (?,?,?,?,'pending','founder',?)").bind(id,type,JSON.stringify(p),rationale,now),
  db.prepare("INSERT INTO agent_action_events (id,approval_id,event_type,actor,details_json,created_at) VALUES (?,?, 'proposed','founder',?,?)").bind(id+":proposed",id,JSON.stringify({action_type:type}),now)
 ]);return json({ok:true,approval:{id,action_type:type,payload:p,rationale,status:"pending",created_at:now}},201)}catch{return json({error:"Approval request could not be recorded."},503)}
}
export async function onRequestPatch({request,env}){
 if(!isAdmin(request,env))return json({error:"Unauthorized"},401);
 const db=env.LEADS_DB||env.NODUS_DB;if(!db)return json({error:"Database is not configured"},503);
 let b;try{b=await request.json()}catch{return json({error:"Invalid JSON"},400)}
 const id=String(b.id||""),decision=String(b.decision||""),note=String(b.note||"").trim();
 if(!id||id.length>80||!["approve","reject"].includes(decision)||note.length>1000)return json({error:"Valid approval id and decision are required."},400);
 try{
  const a=await db.prepare("SELECT id,action_type,payload_json,status FROM approval_requests WHERE id=?").bind(id).first();
  if(!a)return json({error:"Approval request not found."},404);
  if(a.status!=="pending")return json({error:"This request has already been decided."},409);
  const p=JSON.parse(a.payload_json),now=new Date().toISOString();
  if(decision==="reject"){
   await db.batch([
    db.prepare("UPDATE approval_requests SET status='rejected',decided_by='founder',decision_note=?,decided_at=? WHERE id=? AND status='pending'").bind(note,now,id),
    db.prepare("INSERT INTO agent_action_events (id,approval_id,event_type,actor,details_json,created_at) VALUES (?,?, 'rejected','founder',?,?)").bind(id+":rejected",id,JSON.stringify({note}),now)
   ]);return json({ok:true,id,status:"rejected"});
  }
  if(a.action_type==="update_task"){
   const task=await db.prepare("SELECT id FROM agent_tasks WHERE id=?").bind(p.task_id).first();
   if(!task)return json({error:"Target task no longer exists; request was not approved."},404);
   await db.batch([
    db.prepare("UPDATE approval_requests SET status='executed',decided_by='founder',decision_note=?,decided_at=?,executed_at=?,execution_result=? WHERE id=? AND status='pending'").bind(note,now,now,JSON.stringify({task_id:p.task_id,status:p.status}),id),
    db.prepare("UPDATE agent_tasks SET status=?,updated_at=? WHERE id=? AND EXISTS (SELECT 1 FROM approval_requests WHERE id=? AND status='executed')").bind(p.status,now,p.task_id,id),
    db.prepare("INSERT INTO agent_action_events (id,approval_id,event_type,actor,details_json,created_at) VALUES (?,?, 'executed','founder',?,?)").bind(id+":executed",id,JSON.stringify({task_id:p.task_id,status:p.status}),now)
   ]);
  }else{
   await db.batch([
    db.prepare("UPDATE approval_requests SET status='executed',decided_by='founder',decision_note=?,decided_at=?,executed_at=?,execution_result=? WHERE id=? AND status='pending'").bind(note,now,now,JSON.stringify({task_id:id}),id),
    db.prepare("INSERT OR IGNORE INTO agent_tasks (id,title,description,priority,status,due_at,requires_approval,created_by,created_at,updated_at) SELECT id,json_extract(payload_json,'$.title'),json_extract(payload_json,'$.description'),json_extract(payload_json,'$.priority'),'open',json_extract(payload_json,'$.due_at'),0,'approved_agent',?,? FROM approval_requests WHERE id=? AND status='executed'").bind(now,now,id),
    db.prepare("INSERT INTO agent_action_events (id,approval_id,event_type,actor,details_json,created_at) VALUES (?,?, 'executed','founder',?,?)").bind(id+":executed",id,JSON.stringify({task_id:id}),now)
   ]);
  }
  return json({ok:true,id,status:"executed",execution:"Internal D1 task operation completed after founder approval."});
 }catch{return json({error:"Approval execution failed. No external action was attempted."},503)}
}
