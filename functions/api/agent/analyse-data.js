import { isAdmin, json } from "../../_lib/admin.js";

export async function onRequestPost({request,env}){
 if(!isAdmin(request,env))return json({error:"Unauthorized"},401);
 const db=env.LEADS_DB||env.NODUS_DB;if(!db)return json({error:"Database is not configured"},503);
 let body;try{body=await request.json()}catch{return json({error:"Invalid JSON"},400)}
 const sourceId=String(body.source_id||"");if(!sourceId||sourceId.length>80)return json({error:"source_id is required."},400);
 try{
  const source=await db.prepare("SELECT id,name,columns_json,row_count FROM data_sources WHERE id=? AND status='ready'").bind(sourceId).first();
  if(!source)return json({error:"Dataset not found."},404);
  const result=await db.prepare("SELECT record_json FROM data_records WHERE source_id=? ORDER BY row_number LIMIT 250").bind(sourceId).all();
  const rows=(result.results||[]).map(x=>JSON.parse(x.record_json)),columns=JSON.parse(source.columns_json);
  const profile=columns.map(column=>{
   const values=rows.map(row=>String(row[column]===undefined?"":row[column]).trim()),present=values.filter(Boolean);
   const numeric=present.map(value=>Number(value)).filter(Number.isFinite),unique=new Set(present);
   const item={column,non_empty:present.length,missing:values.length-present.length,completeness_pct:values.length?Math.round(present.length/values.length*1000)/10:0,unique_values:unique.size,inferred_type:present.length===0?"empty":numeric.length/present.length>=0.85?"numeric":present.every(value=>!Number.isNaN(Date.parse(value)))?"date_or_time":"text"};
   if(numeric.length){item.numeric_min=Math.min(...numeric);item.numeric_max=Math.max(...numeric);item.numeric_mean=Math.round(numeric.reduce((sum,value)=>sum+value,0)/numeric.length*100)/100;}
   if(unique.size<=8)item.common_values=[...unique].slice(0,8);
   return item;
  });
  const missingColumns=profile.filter(item=>item.missing>0).map(item=>({column:item.column,missing:item.missing,total:rows.length}));
  const summary={dataset:source.name,row_count:rows.length,column_count:columns.length,profile};
  const interpretation={
   engine:"deterministic_data_profile",
   executive_summary:rows.length+" rows and "+columns.length+" columns were profiled from the supplied dataset.",
   observations:profile.map(item=>({column:item.column,type:item.inferred_type,non_empty:item.non_empty,missing:item.missing,unique_values:item.unique_values})),
   data_quality_issues:missingColumns,
   recommended_questions:profile.filter(item=>item.unique_values>Math.max(20,rows.length*0.8)).map(item=>"Check whether "+item.column+" is an identifier or a high-cardinality category."),
   next_steps:["Confirm the dataset grain and primary key.","Resolve material missing values before using the dataset for decisions.","Validate date, currency and status conventions."],
   external_model_calls:0,
   limitations:["Statistical profiling only; no causal analysis, forecast or business outcome is inferred."]
  };
  return json({ok:true,...summary,interpretation,mode:"deterministic_profile"});
 }catch{return json({error:"Dataset analysis failed."},503)}
}
