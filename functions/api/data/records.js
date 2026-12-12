import { isAdmin, json } from "../../_lib/admin.js";
export async function onRequestGet({request,env}){
 if(!isAdmin(request,env))return json({error:"Unauthorized"},401);
 const db=env.LEADS_DB||env.NODUS_DB;if(!db)return json({error:"Database is not configured"},503);
 const id=new URL(request.url).searchParams.get("source_id")||"";
 if(!id||id.length>80)return json({error:"source_id is required"},400);
 try{const source=await db.prepare("SELECT id,name,columns_json,row_count FROM data_sources WHERE id=?").bind(id).first();if(!source)return json({error:"Dataset not found"},404);const r=await db.prepare("SELECT row_number,record_json FROM data_records WHERE source_id=? ORDER BY row_number LIMIT 250").bind(id).all();return json({source:{id:source.id,name:source.name,columns:JSON.parse(source.columns_json),row_count:source.row_count},rows:(r.results||[]).map(x=>({row_number:x.row_number,...JSON.parse(x.record_json)}))})}catch{return json({error:"Unable to read dataset."},503)}
}
