import { isAdmin, json } from "../../_lib/admin.js";
export async function onRequestPost({ request, env }) {
 if (!isAdmin(request,env)) return json({error:"Unauthorized"},401);
 const db=env.LEADS_DB||env.NODUS_DB;if(!db)return json({error:"Database is not configured"},503);
 if(Number(request.headers.get("content-length")||0)>260000)return json({error:"Import exceeds 250 KB"},413);
 let body;try{body=await request.json()}catch{return json({error:"Invalid JSON"},400)}
 if(JSON.stringify(body).length>250000)return json({error:"Import exceeds 250 KB"},413);
 const name=typeof body.name==="string"?body.name.trim().slice(0,120):"";
 const filename=typeof body.filename==="string"?body.filename.trim().slice(0,180):"";
 const columns=Array.isArray(body.columns)?body.columns.map(x=>String(x).trim().slice(0,100)):[];
 const rows=Array.isArray(body.rows)?body.rows:[];
 if(!name||!columns.length||columns.length>50||!rows.length||rows.length>250)return json({error:"Provide a dataset name, 1–50 columns and 1–250 rows."},400);
 if(new Set(columns).size!==columns.length||columns.some(x=>!x))return json({error:"Column names must be non-empty and unique."},400);
 const normalized=[];
 for(let i=0;i<rows.length;i++){
  const source=rows[i];if(!source||typeof source!=="object"||Array.isArray(source))return json({error:"Every row must be an object."},400);
  const row={};
  for(const column of columns){const value=source[column]===undefined||source[column]===null?"":source[column];if(typeof value==="object")return json({error:"Nested values are not supported."},400);const cell=String(value);if(cell.length>3000)return json({error:"A cell exceeds 3,000 characters."},400);row[column]=cell}
  normalized.push(row);
 }
 const id=crypto.randomUUID(),now=new Date().toISOString();
 const statements=[db.prepare("INSERT INTO data_sources (id,name,original_filename,source_type,columns_json,row_count,status,created_at,updated_at) VALUES (?,?,?,'csv',?,?,'ready',?,?)").bind(id,name,filename,JSON.stringify(columns),normalized.length,now,now),...normalized.map((row,index)=>db.prepare("INSERT INTO data_records (id,source_id,row_number,record_json,created_at) VALUES (?,?,?,?,?)").bind(crypto.randomUUID(),id,index+1,JSON.stringify(row),now))];
 try{await db.batch(statements);return json({ok:true,source_id:id,name,columns,row_count:normalized.length,status:"ready"},201)}catch{return json({error:"Import failed. Check migration 0005_general_operations.sql."},503)}
}
