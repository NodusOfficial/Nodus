import { isAdmin, json } from "../../_lib/admin.js";
export async function onRequestGet({request,env}){
 if(!isAdmin(request,env))return json({error:"Unauthorized"},401);
 const db=env.LEADS_DB||env.NODUS_DB;if(!db)return json({error:"Database is not configured"},503);
 try{const r=await db.prepare("SELECT id,name,original_filename,source_type,columns_json,row_count,status,created_at,updated_at FROM data_sources ORDER BY created_at DESC LIMIT 100").all();return json({sources:(r.results||[]).map(x=>({...x,columns:JSON.parse(x.columns_json)}))})}catch{return json({error:"Data workspace schema is not ready."},503)}
}
