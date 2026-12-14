import {createHash} from "node:crypto";
import type {SupabaseClient} from "@supabase/supabase-js";
import {buildBusinessMemory,type EntityRow,type BusinessMemorySnapshot} from "@nodus/memory-engine";
import {analyzeOpportunities,type Finding as OpportunityFinding} from "@nodus/opportunity-engine";
import {analyzeRisks,type RiskFinding} from "@nodus/risk-engine";
import {buildRecommendations,applyOutcomeLearning,scoreVerifiedCandidate,type Candidate,type OutcomeSignal} from "@nodus/recommendation-engine";
import {verifyCandidate} from "@nodus/verification-engine";
import {synthesizeVerifiedSummary} from "./synthesis";
import {planIntelligenceWork} from "./intelligence";
import {calculateBusinessHealth,evaluateProbabilityOutcomes,type ProbabilityEstimateRecord} from "@nodus/probability-engine";

type DB=SupabaseClient<any>;
type Finding=OpportunityFinding|RiskFinding;
type Verified={candidate:Candidate;result:Awaited<ReturnType<typeof verifyCandidate>>};
const hash=(value:unknown)=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
const allowedRules=new Set(["OPP_FOLLOWUP_DUE_V1","OPP_INACTIVITY_14D_V1","OPP_EXPANSION_SIGNAL_V1","RISK_TASK_OVERDUE_V1","RISK_CLIENT_INACTIVITY_V1","RISK_PROJECT_STALLED_V1"]);
function ensure<T>(data:T|null,error:{message:string}|null,label:string):T{if(error||data===null)throw new Error(label+": "+(error?.message??"no data"));return data;}
function chunks<T>(items:T[],size:number){const out:T[][]=[];for(let i=0;i<items.length;i+=size)out.push(items.slice(i,i+size));return out;}
async function getRows(db:DB,table:string,org:string,limit=500){const{data,error}=await db.from(table).select("*").eq("organization_id",org).limit(limit);if(error)throw new Error(table+": "+error.message);return(data??[]) as EntityRow[];}
async function assign(db:DB,org:string,cycle:string,agent:string,objective:string,input:unknown,inputRefs:unknown[]=[],context=""){
 const taskObjective=context?`User objective: ${context}\\n\\nOperator assignment: ${objective}`:objective;
 const{data,error}=await db.from("agent_tasks").insert({organization_id:org,cycle_id:cycle,agent_name:agent,objective:taskObjective,input_refs:inputRefs,input_hash:hash({context,input}),status:"queued",attempt:0}).select("id").single();
 return ensure(data,error,"Central Intelligence could not assign "+agent+" microtask").id as string;
}
async function receipt(db:DB,org:string,cycle:string,id:string,agent:string,result:unknown,details:unknown,status="completed"){
 const{error}=await db.from("agent_tasks").update({status,output_hash:hash(result),completed_at:new Date().toISOString()}).eq("id",id).eq("organization_id",org);if(error)throw new Error("Complete "+agent+" microtask: "+error.message);
 const{error:runError}=await db.from("agent_runs").insert({organization_id:org,cycle_id:cycle,agent_task_id:id,agent_name:agent,agent_version:"1.0.0",result,receipt:{inputOutputHash:hash(result),...((details&&typeof details==="object")?details as object:{})}});if(runError)throw new Error("Persist "+agent+" execution receipt: "+runError.message);
}
async function runMicrotask<T>(db:DB,org:string,cycle:string,id:string,agent:string,work:()=>Promise<T>|T,details:(result:T)=>unknown,maxAttempts=2):Promise<T>{
 let last:unknown;
 for(let attempt=1;attempt<=maxAttempts;attempt++){
  const{error:startError}=await db.from("agent_tasks").update({status:"running",attempt,started_at:new Date().toISOString(),error:null}).eq("id",id).eq("organization_id",org);
  if(startError)throw new Error("Start "+agent+" microtask: "+startError.message);
  try{const result=await work();await receipt(db,org,cycle,id,agent,result,details(result));return result;}
  catch(error){last=error;if(attempt===maxAttempts){await db.from("agent_tasks").update({status:"failed",attempt,completed_at:new Date().toISOString(),error:{message:error instanceof Error?error.message:"Unknown microtask failure"}}).eq("id",id).eq("organization_id",org);throw error;}}
 }
 throw last instanceof Error?last:new Error("Microtask exhausted its retry budget.");
}
async function updateCycle(db:DB,cycle:string,values:Record<string,unknown>){const{error}=await db.from("orchestration_cycles").update(values).eq("id",cycle);if(error)throw new Error("Central Intelligence state update: "+error.message);}
function superviseFindings(findings:Finding[],memory:BusinessMemorySnapshot){
 const accepted:Finding[]=[];const rejected:Array<{id:string;reason:string}>=[];const seen=new Set<string>();
 for(const f of findings){
  if(seen.has(f.id)){rejected.push({id:f.id,reason:"Duplicate finding identifier."});continue;}seen.add(f.id);
  if(!allowedRules.has(f.ruleId)){rejected.push({id:f.id,reason:"Rule is not registered with Central Intelligence."});continue;}
  const sourceRows=(memory as unknown as Record<string,EntityRow[]>)[f.sourceTable];
  const source=sourceRows?.find(row=>row.id===f.sourceId);
  if(!source||source.organization_id!==memory.organizationId){rejected.push({id:f.id,reason:"Source is missing from the approved business memory snapshot."});continue;}
  if(!Object.prototype.hasOwnProperty.call(source,f.sourceField)||JSON.stringify(source[f.sourceField])!==JSON.stringify(f.observedValue)){rejected.push({id:f.id,reason:"Finding does not match the source snapshot."});continue;}
  if(!f.title.trim()||!f.rationale.trim()||!f.suggestedAction.trim()||!["low","medium","high","urgent"].includes(f.priority)){rejected.push({id:f.id,reason:"Finding failed the output contract."});continue;}
  accepted.push(f);
 }
 return{accepted,rejected};
}
export async function runOrganizationCycle(db:DB,organizationId:string,triggerType:"event"|"scheduled"|"manual"|"demo"="manual",objective?:string,workMode:"free"|"advanced"="free"){
 let objectiveContext=objective?.trim().slice(0,4000)??"";
 const{data:workspacePlan,error:workspacePlanError}=await db.from("organizations").select("plan,access_tier").eq("id",organizationId).single();
 if(workspacePlanError||!workspacePlan)throw new Error("Load workspace plan: "+(workspacePlanError?.message??"workspace not found"));
 const recordLimit=workMode==="advanced"?(workspacePlan.access_tier==="growth"?5000:2000):500;
 const{data:active,error:activeError}=await db.from("orchestration_cycles").select("id").eq("organization_id",organizationId).eq("status","running").limit(1).maybeSingle();
 if(activeError)throw new Error("Check active orchestration cycle: "+activeError.message);
 if(active)return{cycleId:active.id as string,status:"running",published:0,rejected:0,counts:{}};
 const{data:cycle,error:cycleError}=await db.from("orchestration_cycles").insert({organization_id:organizationId,trigger_type:triggerType,status:"running",current_stage:"memory",started_at:new Date().toISOString()}).select("id").single();
 if(cycleError||!cycle){const{data:existing}=await db.from("orchestration_cycles").select("id").eq("organization_id",organizationId).eq("status","running").limit(1).maybeSingle();if(existing)return{cycleId:existing.id as string,status:"running",published:0,rejected:0,counts:{}};throw new Error("Start orchestration cycle: "+(cycleError?.message??"no cycle created"));}
 const cycleId=cycle.id as string;
 try{
  const[clients,projects,tasks,opportunities,events,communications,settings,directives,feedback,outcomes]=await Promise.all([getRows(db,"clients",organizationId,recordLimit),getRows(db,"projects",organizationId,recordLimit),getRows(db,"tasks",organizationId,recordLimit),getRows(db,"opportunities",organizationId,recordLimit),getRows(db,"events",organizationId,recordLimit),getRows(db,"communications",organizationId,recordLimit),db.from("organization_settings").select("*").eq("organization_id",organizationId).maybeSingle(),db.from("business_directives").select("id,title,objective,priority,cadence").eq("organization_id",organizationId).eq("status","active").limit(30),db.from("work_feedback").select("feedback_type,message,work_request_id").eq("organization_id",organizationId).order("created_at",{ascending:false}).limit(20),db.from("recommendation_outcomes").select("outcome,created_at,recommendations(source_finding_id)").eq("organization_id",organizationId).gte("created_at",new Date(Date.now()-90*86400000).toISOString()).order("created_at",{ascending:false}).limit(500)]);
  if(settings.error)throw new Error(settings.error.message);
  if(directives.error)throw new Error("Load active business directives: "+directives.error.message);
  if(feedback.error)throw new Error("Load user feedback context: "+feedback.error.message);
  if(outcomes.error)throw new Error("Load recommendation outcome history: "+outcomes.error.message);
  const outcomeSignals:OutcomeSignal[]=(outcomes.data??[]).flatMap((row:any)=>{const recommendation=Array.isArray(row.recommendations)?row.recommendations[0]:row.recommendations;return recommendation?.source_finding_id?[{findingId:String(recommendation.source_finding_id),outcome:row.outcome as OutcomeSignal["outcome"],createdAt:row.created_at}]:[];});
  const directiveContext=(directives.data??[]).map((d:any)=>`Standing objective [${d.priority}/${d.cadence}] ${d.title}: ${d.objective}`).join("\\n");
  const feedbackContext=(feedback.data??[]).filter((x:any)=>x.message).map((x:any)=>`User feedback (${x.feedback_type}): ${x.message}`).join("\\n");
  objectiveContext=[objectiveContext,directiveContext,feedbackContext].filter(Boolean).join("\\n\\n").slice(0,8000);
  const intelligencePlan=await planIntelligenceWork(objectiveContext||"Establish a verified operating picture of this business and identify the most important next actions.",workMode==="advanced"&&process.env.NODUS_ENABLE_MODEL_PLANNING==="true");
  const planContext={desiredOutcome:intelligencePlan.desiredOutcome,successCriteria:intelligencePlan.successCriteria,assumptions:intelligencePlan.assumptions,requiredClarifications:intelligencePlan.requiredClarifications,assignments:intelligencePlan.assignments,riskNotes:intelligencePlan.riskNotes,plannerModel:intelligencePlan.plannerModel};
  objectiveContext=[objectiveContext,"Central Intelligence execution plan: "+JSON.stringify(planContext)].filter(Boolean).join("\\n\\n").slice(0,8000);
  const {error:planLogError}=await db.from("activity_logs").insert({organization_id:organizationId,actor_type:"central_intelligence",action:"objective_plan_created",entity_type:"orchestration_cycle",entity_id:cycleId,details:{plan:planContext}});
  if(planLogError)throw new Error("Persist Central Intelligence objective plan: "+planLogError.message);
  const assignmentPurpose=(agent:string,fallback:string)=>intelligencePlan.assignments.find(x=>x.agent===agent)?.purpose??fallback;
  const input={organizationId,clients,projects,tasks,opportunities,events,communications};
  const memory=buildBusinessMemory(input);const snapshotHash=hash(memory);
  const memoryUnits=[["clients",clients],["projects",projects],["tasks",tasks],["opportunities",opportunities],["events",events],["communications",communications]] as const;
  const memoryReceipts=await Promise.all(memoryUnits.map(async([table,records])=>{const id=await assign(db,organizationId,cycleId,"memory",assignmentPurpose("memory",`Validate and index the ${table} records in the approved tenant snapshot.`),{snapshotHash,table,count:records.length},records.slice(0,100).map(row=>({table,id:row.id})),objectiveContext);return runMicrotask(db,organizationId,cycleId,id,"memory",()=>({table,recordsValidated:records.length,sourceIds:records.map(row=>row.id)}),result=>({snapshotHash,recordCount:records.length,objective:objectiveContext}));}));
  const{error:snapshotError}=await db.from("business_memory_snapshots").insert({organization_id:organizationId,cycle_id:cycleId,snapshot:memory,snapshot_hash:snapshotHash,source_counts:memory.counts});if(snapshotError)throw new Error("Persist business memory: "+snapshotError.message);
  const health=calculateBusinessHealth(memory,new Date(),{neglectedClientDays:Number(settings.data?.neglected_client_days??14),stalledProjectDays:Number(settings.data?.stalled_project_days??10)});
  const probabilityRows=health.probabilities.map(p=>({organization_id:organizationId,cycle_id:cycleId,entity_type:p.entityType,entity_id:p.entityId,metric:p.metric,prior_probability:p.prior,updated_probability:p.updated,evidence:p.evidence,evidence_strength:p.evidenceStrength,model_version:p.modelVersion,calibration_status:"heuristic_unvalidated",snapshot_hash:snapshotHash}));
  for(const batch of chunks(probabilityRows,250)){const{error}=await db.from("entity_probability_estimates").insert(batch);if(error)throw new Error("Persist probability estimates: "+error.message);}
  const cutoff=new Date(Date.now()-180*86400000).toISOString();const{data:historicalEstimates,error:estimateReadError}=await db.from("entity_probability_estimates").select("id,organization_id,entity_type,entity_id,metric,updated_probability,created_at").eq("organization_id",organizationId).gte("created_at",cutoff).order("created_at",{ascending:false}).limit(10000);if(estimateReadError)throw new Error("Load historical probability forecasts: "+estimateReadError.message);
  const observedOutcomes=evaluateProbabilityOutcomes((historicalEstimates??[]) as ProbabilityEstimateRecord[],memory,new Date());for(const batch of chunks(observedOutcomes,250)){const{error}=await db.from("probability_outcomes").upsert(batch,{onConflict:"probability_estimate_id",ignoreDuplicates:true});if(error)throw new Error("Persist observed probability outcomes: "+error.message);}
  const meanBrierScore=observedOutcomes.length?observedOutcomes.reduce((sum,x)=>sum+x.brier_score,0)/observedOutcomes.length:null;
  const{error:healthError}=await db.from("business_health_snapshots").insert({organization_id:organizationId,cycle_id:cycleId,overall_score:health.overall,dimensions:health.dimensions,probability_summary:{count:health.probabilities.length,byMetric:Object.fromEntries(["client_churn","project_delay","opportunity_conversion","relationship_strength","task_completion"].map(metric=>[metric,health.probabilities.filter(p=>p.metric===metric).length])),outcomesEvaluated:observedOutcomes.length,meanBrierScore},model_version:health.modelVersion,calibration_status:"heuristic_unvalidated"});
  if(healthError)throw new Error("Persist business health snapshot: "+healthError.message);
  await updateCycle(db,cycleId,{current_stage:"opportunity_and_risk"});
  const oppBatches=chunks(opportunities,25);
  const riskUnits=[...tasks.map(row=>({table:"tasks",row})),...clients.map(row=>({table:"clients",row})),...projects.map(row=>({table:"projects",row}))];const riskBatches=chunks(riskUnits,25);
  const opportunityWork=Promise.all((oppBatches.length?oppBatches:[[]]).map(async(batch,index)=>{const refs=batch.map(row=>({table:"opportunities",id:row.id}));const id=await assign(db,organizationId,cycleId,"opportunity",assignmentPurpose("opportunity",`Inspect opportunity micro-batch ${index+1} for inactivity, due follow-ups and explicit expansion signals.`),{snapshotHash,recordIds:batch.map(row=>row.id)},refs,objectiveContext);return runMicrotask(db,organizationId,cycleId,id,"opportunity",()=>analyzeOpportunities({...memory,opportunities:batch}),findings=>({snapshotHash,recordsInspected:batch.length,findingsProduced:findings.length}));}));
  const riskWork=Promise.all((riskBatches.length?riskBatches:[[]]).map(async(batch,index)=>{const refs=batch.map(x=>({table:x.table,id:x.row.id}));const id=await assign(db,organizationId,cycleId,"risk",assignmentPurpose("risk",`Inspect operational micro-batch ${index+1} for overdue work, neglected clients and stalled projects.`),{snapshotHash,recordRefs:refs},refs,objectiveContext);const subset={...memory,tasks:batch.filter(x=>x.table==="tasks").map(x=>x.row),clients:batch.filter(x=>x.table==="clients").map(x=>x.row),projects:batch.filter(x=>x.table==="projects").map(x=>x.row)};return runMicrotask(db,organizationId,cycleId,id,"risk",()=>analyzeRisks(subset,new Date(),{neglectedClientDays:Number(settings.data?.neglected_client_days??14),stalledProjectDays:Number(settings.data?.stalled_project_days??10)}),findings=>({snapshotHash,recordsInspected:batch.length,findingsProduced:findings.length}));}));
  const [oppResults,riskResults]=await Promise.all([opportunityWork,riskWork]);
  const supervised=superviseFindings([...oppResults.flat(),...riskResults.flat()],memory);
  if(supervised.rejected.length)await db.from("activity_logs").insert({organization_id:organizationId,actor_type:"central_intelligence",action:"findings_rejected_by_supervisor",entity_type:"orchestration_cycle",entity_id:cycleId,details:{rejected:supervised.rejected}});
  await updateCycle(db,cycleId,{current_stage:"recommendation"});
  const recommendationBatches=chunks(supervised.accepted,20);const recommendationResults=await Promise.all((recommendationBatches.length?recommendationBatches:[[]]).map(async(batch,index)=>{const id=await assign(db,organizationId,cycleId,"recommendation",assignmentPurpose("recommendation",`Convert supervised findings in micro-batch ${index+1} into ranked, actionable recommendations.`),{findingIds:batch.map(x=>x.id)},batch.map(x=>({findingId:x.id,sourceId:x.sourceId})),objectiveContext);return runMicrotask(db,organizationId,cycleId,id,"recommendation",()=>buildRecommendations(batch),candidates=>({findingsReceived:batch.length,candidatesProduced:candidates.length}));}));
  const candidates=applyOutcomeLearning(recommendationResults.flat(),outcomeSignals);await updateCycle(db,cycleId,{current_stage:"verification"});
  const verificationBatches=chunks(candidates,20);const verificationResults=await Promise.all((verificationBatches.length?verificationBatches:[[]]).map(async(batch,index)=>{const id=await assign(db,organizationId,cycleId,"verification",assignmentPurpose("verification",`Independently reload evidence and verify recommendation micro-batch ${index+1} before publication.`),{findingIds:batch.map(x=>x.findingId)},batch.map(x=>({table:x.sourceTable,id:x.sourceId,field:x.sourceField})),objectiveContext);return runMicrotask(db,organizationId,cycleId,id,"verification",()=>Promise.all(batch.map(async candidate=>{const result=await verifyCandidate(candidate,organizationId,async(table,sourceId,org)=>{const{data,error}=await db.from(table).select("*").eq("id",sourceId).eq("organization_id",org).maybeSingle();if(error)throw new Error("Evidence reload: "+error.message);return data as EntityRow|null;});return{candidate,result};})),checks=>({checked:checks.length,accepted:checks.filter(x=>x.result.accepted).length,rejected:checks.filter(x=>!x.result.accepted).length}));}));
  const verified=verificationResults.flat().map(({candidate,result})=>({candidate:result.accepted?scoreVerifiedCandidate(candidate,result):candidate,result}));await updateCycle(db,cycleId,{current_stage:"publish"});
  const monthStart=new Date();monthStart.setUTCDate(1);monthStart.setUTCHours(0,0,0,0);
  const monthlyLimit=workspacePlan.plan==="free"?50:Number.POSITIVE_INFINITY;
  const{count:monthlyUsedCount,error:usageError}=await db.from("recommendations").select("id",{count:"exact",head:true}).eq("organization_id",organizationId).eq("status","published").gte("published_at",monthStart.toISOString());
  if(usageError)throw new Error("Check monthly recommendation allowance: "+usageError.message);
  let monthlyUsed=monthlyUsedCount??0;let quotaWithheld=0;
  let published=0;let verificationRejected=0;
  for(const{candidate,result}of verified){
   if(result.accepted&&monthlyUsed>=monthlyLimit){quotaWithheld++;continue;}
   const now=new Date().toISOString();const payload={organization_id:organizationId,cycle_id:cycleId,title:candidate.title,rationale:candidate.rationale,suggested_action:candidate.suggestedAction,priority:candidate.priority,priority_score:candidate.priorityScore,priority_breakdown:candidate.priorityBreakdown??{},confidence:result.confidence,confidence_basis:result.confidenceBasis,status:result.accepted?"published":"rejected",source_finding_type:candidate.findingType,source_finding_id:candidate.findingId,verification_result:{accepted:result.accepted,reason:result.reason,alternative_explanation:result.alternativeExplanation,confidence_basis:result.confidenceBasis},published_at:result.accepted?now:null};
   const{data:rec,error:recError}=await db.from("recommendations").upsert(payload,{onConflict:"organization_id,cycle_id,source_finding_type,source_finding_id"}).select("id").single();const recId=ensure(rec,recError,"Persist recommendation").id as string;
   if(!result.accepted){verificationRejected++;continue;}
   const{error:deleteError}=await db.from("recommendation_evidence").delete().eq("recommendation_id",recId);if(deleteError)throw new Error(deleteError.message);
   const{error:evidenceError}=await db.from("recommendation_evidence").insert({recommendation_id:recId,organization_id:organizationId,source_table:candidate.sourceTable,source_id:candidate.sourceId,source_field:candidate.sourceField,observed_value:candidate.observedValue,explanation:candidate.rationale});if(evidenceError)throw new Error(evidenceError.message);
   const{error:feedError}=await db.from("operations_feed").upsert({organization_id:organizationId,recommendation_id:recId},{onConflict:"organization_id,recommendation_id"});if(feedError)throw new Error(feedError.message);published++;monthlyUsed++;
  }
  const rejected=supervised.rejected.length+verificationRejected;const status=(rejected||quotaWithheld)?"partial":"completed";
  const summary=await synthesizeVerifiedSummary(verified.filter(x=>x.result.accepted).map(({candidate,result})=>({title:candidate.title,rationale:candidate.rationale,suggestedAction:candidate.suggestedAction,priority:candidate.priority,confidence:result.confidence})),workMode==="advanced"&&process.env.NODUS_ENABLE_MODEL_PLANNING==="true");
  const executiveSummary=quotaWithheld?summary.summary+" "+quotaWithheld+" verified recommendation(s) were held because this workspace reached its 50-per-month free allowance.":summary.summary;
  await updateCycle(db,cycleId,{status,current_stage:"completed",completed_at:new Date().toISOString(),executive_summary:executiveSummary});
  if((directives.data??[]).length)await db.from("business_directives").update({last_run_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("organization_id",organizationId).eq("status","active");
  const{error:logError}=await db.from("activity_logs").insert({organization_id:organizationId,actor_type:"central_intelligence",action:"orchestration_cycle_completed",entity_type:"orchestration_cycle",entity_id:cycleId,details:{published,rejected,quotaWithheld,monthlyRecommendationAllowance:monthlyLimit===Number.POSITIVE_INFINITY?"unlimited":monthlyLimit,monthlyRecommendationsUsed:monthlyUsed,triggerType,objective:objectiveContext,workMode,recordLimit,counts:memory.counts,businessHealth:health.overall,probabilityEstimates:health.probabilities.length,learningSignals:outcomeSignals.length,memoryMicrotasks:memoryReceipts.length,opportunityMicrotasks:Math.max(oppBatches.length,1),riskMicrotasks:Math.max(riskBatches.length,1),recommendationMicrotasks:Math.max(recommendationBatches.length,1),verificationMicrotasks:Math.max(verificationBatches.length,1),executive_summary:executiveSummary,synthesis_model:summary.model}});
  if(logError)throw new Error("Persist central intelligence activity: "+logError.message);
  return{cycleId,status,published,rejected,counts:memory.counts,summary:executiveSummary,objective:objectiveContext,plan:planContext,workMode,businessHealth:health};
 }catch(error){await db.from("orchestration_cycles").update({status:"failed",current_stage:"failed",completed_at:new Date().toISOString(),error:{message:error instanceof Error?error.message:"Unknown error"}}).eq("id",cycleId);throw error;}
}
