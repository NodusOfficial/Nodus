import { isAdmin, json } from "../../_lib/admin.js";
import { createNodusModelAdapter } from "../../../engine/model-adapter.js";
export async function onRequestPost({request,env}){
 if(!isAdmin(request,env))return json({error:"Unauthorized"},401);
 const db=env.LEADS_DB||env.NODUS_DB;if(!db)return json({error:"Database is not configured"},503);
 let b;try{b=await request.json()}catch{return json({error:"Invalid JSON"},400)}
 const sourceId=String(b.source_id||"");if(!sourceId||sourceId.length>80)return json({error:"source_id is required."},400);
 try{
  const source=await db.prepare("SELECT id,name,columns_json,row_count FROM data_sources WHERE id=? AND status='ready'").bind(sourceId).first();
  if(!source)return json({error:"Dataset not found."},404);
  const r=await db.prepare("SELECT record_json FROM data_records WHERE source_id=? ORDER BY row_number LIMIT 250").bind(sourceId).all();
  const rows=(r.results||[]).map(x=>JSON.parse(x.record_json)),columns=JSON.parse(source.columns_json);
  const profile=columns.map(column=>{
   const values=rows.map(row=>String(row[column]===undefined?"":row[column]).trim()),present=values.filter(Boolean);
   const numeric=present.map(v=>Number(v)).filter(Number.isFinite),unique=new Set(present);
   const item={column,non_empty:present.length,missing:values.length-present.length,completeness_pct:values.length?Math.round(present.length/values.length*1000)/10:0,unique_values:unique.size,inferred_type:present.length===0?"empty":numeric.length/present.length>=0.85?"numeric":present.every(v=>!Number.isNaN(Date.parse(v)))?"date_or_time":"text"};
   if(numeric.length){item.numeric_min=Math.min(...numeric);item.numeric_max=Math.max(...numeric);item.numeric_mean=Math.round(numeric.reduce((a,x)=>a+x,0)/numeric.length*100)/100}
   if(unique.size<=8)item.common_values=[...unique].slice(0,8);
   return item;
  });
  const summary={dataset:source.name,row_count:rows.length,column_count:columns.length,profile};
  let interpretation=null;
  const model=createNodusModelAdapter(env,{maxTokens:1000});
  if(model){
   try{
    interpretation=await model.complete({
     system:"You are NODUS Data Intelligence. Interpret only the supplied aggregate data profile. Identify quality issues, patterns worth investigating and specific next questions. Do not invent values, causal claims or business outcomes. Clearly distinguish observations from hypotheses. Return JSON with keys: executive_summary, observations, data_quality_issues, recommended_questions, next_steps.",
     input:summary
    });
   }catch{interpretation={unavailable:true}}
  }
  return json({ok:true,...summary,interpretation,mode:"deterministic-profile-with-optional-provider-neutral-model",model:model?.model||null,provider:model?.provider||null});
 }catch{return json({error:"Dataset analysis failed."},503)}
}
