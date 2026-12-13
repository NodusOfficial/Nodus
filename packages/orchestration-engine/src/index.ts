import {createHash} from "node:crypto";
import type {SupabaseClient} from "@supabase/supabase-js";
import {buildBusinessMemory,type EntityRow} from "@nodus/memory-engine";
import {analyzeOpportunities} from "@nodus/opportunity-engine";
import {analyzeRisks} from "@nodus/risk-engine";
import {buildRecommendations} from "@nodus/recommendation-engine";
import {verifyCandidate} from "@nodus/verification-engine";
import {synthesizeVerifiedSummary} from "./synthesis";
type DB=SupabaseClient<any>;const hash=(v:unknown)=>createHash("sha256").update(JSON.stringify(v)).digest("hex");
function ensure<T>(data:T|null,error:{message:string}|null,label:string):T{if(error||data===null)throw new Error(label+": "+(error?.message??"no data"));return data;}
async function getRows(db:DB,table:string,org:string){const {data,error}=await db.from(table).select("*").eq("organization_id",org).limit(2000);if(error)throw new Error(table+": "+error.message);return(data??[]) as EntityRow[];}
async function assign(db:DB,org:string,cycle:string,agent:string,objective:string,input:unknown){const {data,error}=await db.from("agent_tasks").insert({organization_id:org,cycle_id:cycle,agent_name:agent,objective,input_refs:[],input_hash:hash(input),status:"running",started_at:new Date().toISOString(),attempt:1}).select("id").single();return ensure(data,error,"Assign "+agent).id as string;}
async function receipt(db:DB,org:string,cycle:string,id:string,agent:string,result:unknown,details:unknown,status="completed"){const {error}=await db.from("agent_tasks").update({status,output_hash:hash(result),completed_at:new Date().toISOString()}).eq("id",id).eq("organization_id",org);if(error)throw new Error("Complete "+agent+": "+error.message);const {error:runError}=await db.from("agent_runs").insert({organization_id:org,cycle_id:cycle,agent_task_id:id,agent_name:agent,agent_version:"1.0.0",result,receipt:{inputOutputHash:hash(result),...((details&&typeof details==="object")?details as object:{})}});if(runError)throw new Error("Persist "+agent+" receipt: "+runError.message);}
export async function runOrganizationCycle(db:DB,organizationId:string,triggerType:"event"|"scheduled"|"manual"|"demo"="manual"){
 const {data:cycle,error:cycleError}=await db.from("orchestration_cycles").insert({organization_id:organizationId,trigger_type:triggerType,status:"running",current_stage:"memory",started_at:new Date().toISOString()}).select("id").single();const cycleId=ensure(cycle,cycleError,"Start orchestration cycle").id as string;
 try{
  const [clients,projects,tasks,opportunities,events,settings]=await Promise.all([getRows(db,"clients",organizationId),getRows(db,"projects",organizationId),getRows(db,"tasks",organizationId),getRows(db,"opportunities",organizationId),getRows(db,"events",organizationId),db.from("organization_settings").select("*").eq("organization_id",organizationId).maybeSingle()]);
  if(settings.error)throw new Error(settings.error.message);
  const input={organizationId,clients,projects,tasks,opportunities,events};
  const memoryTask=await assign(db,organizationId,cycleId,"memory","Validate tenant-scoped records and construct the current business memory snapshot.",input);
  const memory=buildBusinessMemory(input);const snapshotHash=hash(memory);
  const {error:snapshotError}=await db.from("business_memory_snapshots").insert({organization_id:organizationId,cycle_id:cycleId,snapshot:memory,snapshot_hash:snapshotHash,source_counts:memory.counts});if(snapshotError)throw new Error("Persist business memory: "+snapshotError.message);
  await receipt(db,organizationId,cycleId,memoryTask,"memory",memory,{snapshotHash,sourceCounts:memory.counts,warnings:memory.warnings});
  await db.from("orchestration_cycles").update({current_stage:"opportunity_and_risk"}).eq("id",cycleId);
  const [oppTask,riskTask]=await Promise.all([assign(db,organizationId,cycleId,"opportunity","Detect untouched, follow-up and expansion opportunities from the approved business snapshot.",{snapshotHash}),assign(db,organizationId,cycleId,"risk","Detect overdue tasks, neglected clients and stalled projects from the approved business snapshot.",{snapshotHash})]);
  const thresholds={neglectedClientDays:Number(settings.data?.neglected_client_days??14),stalledProjectDays:Number(settings.data?.stalled_project_days??10)};
  const [oppFindings,riskFindings]=await Promise.all([Promise.resolve(analyzeOpportunities(memory)),Promise.resolve(analyzeRisks(memory,new Date(),thresholds))]);
  await Promise.all([receipt(db,organizationId,cycleId,oppTask,"opportunity",oppFindings,{snapshotHash,findingCount:oppFindings.length}),receipt(db,organizationId,cycleId,riskTask,"risk",riskFindings,{snapshotHash,findingCount:riskFindings.length})]);
  await db.from("orchestration_cycles").update({current_stage:"recommendation"}).eq("id",cycleId);
  const recTask=await assign(db,organizationId,cycleId,"recommendation","Convert accepted specialist findings into ranked, actionable recommendation candidates.",{opportunityCount:oppFindings.length,riskCount:riskFindings.length});
  const candidates=buildRecommendations([...oppFindings,...riskFindings]);await receipt(db,organizationId,cycleId,recTask,"recommendation",candidates,{candidateCount:candidates.length});
  await db.from("orchestration_cycles").update({current_stage:"verification"}).eq("id",cycleId);
  const verifyTask=await assign(db,organizationId,cycleId,"verification","Independently reload every cited source and verify tenant, field value, rule and action contract before publication.",{candidateCount:candidates.length});
  const verified=[] as Array<{candidate:typeof candidates[number];result:Awaited<ReturnType<typeof verifyCandidate>>}>;
  for(const candidate of candidates){const result=await verifyCandidate(candidate,organizationId,async(table,id,org)=>{const {data,error}=await db.from(table).select("*").eq("id",id).eq("organization_id",org).maybeSingle();if(error)throw new Error("Evidence reload: "+error.message);return data as EntityRow|null;});verified.push({candidate,result});}
  await receipt(db,organizationId,cycleId,verifyTask,"verification",verified,{accepted:verified.filter(x=>x.result.accepted).length,rejected:verified.filter(x=>!x.result.accepted).length});
  await db.from("orchestration_cycles").update({current_stage:"publish"}).eq("id",cycleId);
  let published=0;let rejected=0;
  for(const {candidate,result} of verified){
   const payload={organization_id:organizationId,cycle_id:cycleId,title:candidate.title,rationale:candidate.rationale,suggested_action:candidate.suggestedAction,priority:candidate.priority,confidence:result.confidence,confidence_basis:result.confidenceBasis,status:result.accepted?"published":"rejected",source_finding_type:candidate.findingType,source_finding_id:candidate.findingId,verification_result:{accepted:result.accepted,reason:result.reason}};
   const {data:rec,error:recError}=await db.from("recommendations").upsert(payload,{onConflict:"organization_id,cycle_id,source_finding_type,source_finding_id"}).select("id").single();const recId=ensure(rec,recError,"Persist recommendation").id as string;
   if(!result.accepted){rejected++;continue;}
   const {error:evidenceDeleteError}=await db.from("recommendation_evidence").delete().eq("recommendation_id",recId);if(evidenceDeleteError)throw new Error(evidenceDeleteError.message);
   const {error:evidenceError}=await db.from("recommendation_evidence").insert({recommendation_id:recId,organization_id:organizationId,source_table:candidate.sourceTable,source_id:candidate.sourceId,source_field:candidate.sourceField,observed_value:candidate.observedValue,explanation:candidate.rationale});if(evidenceError)throw new Error(evidenceError.message);
   const {error:feedError}=await db.from("operations_feed").upsert({organization_id:organizationId,recommendation_id:recId},{onConflict:"organization_id,recommendation_id"});if(feedError)throw new Error(feedError.message);published++;
  }
  const summary=await synthesizeVerifiedSummary(verified.filter(x=>x.result.accepted).map(({candidate,result})=>({title:candidate.title,rationale:candidate.rationale,suggestedAction:candidate.suggestedAction,priority:candidate.priority,confidence:result.confidence})));
  const status=rejected?"partial":"completed";const {error:cycleUpdateError}=await db.from("orchestration_cycles").update({status,current_stage:"completed",completed_at:new Date().toISOString(),executive_summary:summary.summary}).eq("id",cycleId);if(cycleUpdateError)throw new Error(cycleUpdateError.message);
  await db.from("activity_logs").insert({organization_id:organizationId,actor_type:"central_intelligence",action:"orchestration_cycle_completed",entity_type:"orchestration_cycle",entity_id:cycleId,details:{published,rejected,triggerType,counts:memory.counts,executive_summary:summary.summary,synthesis_model:summary.model}});
  return{cycleId,status,published,rejected,counts:memory.counts};
 }catch(error){await db.from("orchestration_cycles").update({status:"failed",current_stage:"failed",completed_at:new Date().toISOString(),error:{message:error instanceof Error?error.message:"Unknown error"}}).eq("id",cycleId);throw error;}
}
