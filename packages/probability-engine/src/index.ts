import type {BusinessMemorySnapshot,EntityRow} from "@nodus/memory-engine";

export type ProbabilityEvidence={signal:string;description:string;likelihoodRatio:number;observedValue:unknown;sourceIds:string[]};
export type ProbabilityEstimate={entityType:"client"|"project"|"task"|"opportunity";entityId:string;metric:"client_churn"|"project_delay"|"opportunity_conversion"|"relationship_strength"|"task_completion";prior:number;updated:number;evidence:ProbabilityEvidence[];evidenceStrength:number;modelVersion:"bayes-rules-v1"};
export type HealthDimension={score:number|null;sampleSize:number;basis:string};
export type BusinessHealth={overall:number|null;dimensions:{client:HealthDimension;project:HealthDimension;opportunity:HealthDimension;task:HealthDimension;relationship:HealthDimension};probabilities:ProbabilityEstimate[];modelVersion:"bayes-rules-v1";calibration:"heuristic-priors-and-likelihood-ratios"};
const clamp=(n:number)=>Math.min(.995,Math.max(.005,n));
function posterior(prior:number,evidence:ProbabilityEvidence[]){let odds=prior/(1-prior);for(const item of evidence)odds*=item.likelihoodRatio;return clamp(odds/(1+odds));}
function estimate(entityType:ProbabilityEstimate["entityType"],entityId:string,metric:ProbabilityEstimate["metric"],prior:number,evidence:ProbabilityEvidence[]):ProbabilityEstimate{return{entityType,entityId,metric,prior,updated:posterior(prior,evidence),evidence,evidenceStrength:Number((1-Math.exp(-evidence.length/2)).toFixed(3)),modelVersion:"bayes-rules-v1"};}
const time=(v:unknown)=>typeof v==="string"?Date.parse(v):Number.NaN;
const daysSince=(v:unknown,now:number)=>Number.isFinite(time(v))?Math.max(0,Math.floor((now-time(v))/86400000)):null;
const rows=(value:unknown):EntityRow[]=>Array.isArray(value)?value as EntityRow[]:[];
function dimension(values:number[],positiveIsHealthy:boolean):HealthDimension{if(!values.length)return{score:null,sampleSize:0,basis:"No source records; score withheld."};const average=values.reduce((a,b)=>a+b,0)/values.length;return{score:Math.round((positiveIsHealthy?average:1-average)*100),sampleSize:values.length,basis:"Mean of entity-level posterior estimates; not a financial or service guarantee."};}
export function calculateBusinessHealth(memory:BusinessMemorySnapshot,now=new Date(),thresholds={neglectedClientDays:14,stalledProjectDays:10}):BusinessHealth{
 const clients=rows(memory.clients),projects=rows(memory.projects),tasks=rows(memory.tasks),opportunities=rows(memory.opportunities),events=rows(memory.recentEvents),communications=rows(memory.communications);const nowMs=now.getTime();const probabilities:ProbabilityEstimate[]=[];
 const clientChurn:number[]=[],relationship:number[]=[],projectDelay:number[]=[],taskCompletion:number[]=[],opportunityConversion:number[]=[];
 for(const client of clients){
  if(!["active","prospect"].includes(String(client.status)))continue;
  const relatedProjects=projects.filter(p=>p.client_id===client.id),relatedTasks=tasks.filter(t=>t.client_id===client.id),relatedOpps=opportunities.filter(o=>o.client_id===client.id);
  const clientCommunications=communications.filter(m=>m.client_id===client.id);const lastCommunication=clientCommunications.map(m=>m.occurred_at).filter((x):x is string=>typeof x==="string").sort((a,b)=>time(b)-time(a))[0];const lastInteraction=[client.last_interaction_at,lastCommunication].filter((x):x is string=>typeof x==="string").sort((a,b)=>time(b)-time(a))[0];const idle=daysSince(lastInteraction,nowMs);const overdue=relatedTasks.filter(t=>!["completed","cancelled"].includes(String(t.status))&&Number.isFinite(time(t.due_at))&&time(t.due_at)<nowMs);
  const onHold=relatedProjects.filter(p=>p.status==="on_hold");
  const churnEvidence:ProbabilityEvidence[]=[];
  if(idle!==null&&idle>=thresholds.neglectedClientDays)churnEvidence.push({signal:"relationship_inactivity",description:`No recorded client interaction for ${idle} days across stored activities and communications.`,likelihoodRatio:idle>=60?4:idle>=30?2.6:1.8,observedValue:lastInteraction,sourceIds:[String(client.id),...clientCommunications.slice(0,5).map(x=>String(x.id))]});
  if(overdue.length)churnEvidence.push({signal:"unresolved_client_commitments",description:`${overdue.length} linked task(s) are overdue.`,likelihoodRatio:1.35,observedValue:overdue.length,sourceIds:overdue.map(x=>String(x.id))});
  if(onHold.length)churnEvidence.push({signal:"on_hold_delivery",description:`${onHold.length} linked project(s) are on hold.`,likelihoodRatio:1.5,observedValue:onHold.length,sourceIds:onHold.map(x=>String(x.id))});
  const churn=estimate("client",String(client.id),"client_churn",.12,churnEvidence);probabilities.push(churn);clientChurn.push(churn.updated);
  const clientEvents=events.filter(e=>e.entity_type==="client"&&e.entity_id===client.id);const completed=relatedProjects.filter(p=>p.status==="completed");
  const relEvidence:ProbabilityEvidence[]=[];
  if(idle!==null)relEvidence.push({signal:"interaction_recency",description:`Last recorded interaction or communication ${idle} days ago.`,likelihoodRatio:idle<=7?2.2:idle<=21?1.25:idle<=45?.75:.45,observedValue:lastInteraction,sourceIds:[String(client.id),...clientCommunications.slice(0,5).map(x=>String(x.id))]});
  if(clientEvents.length)relEvidence.push({signal:"recorded_relationship_activity",description:`${clientEvents.length} recorded client events in memory.`,likelihoodRatio:1+Math.min(1,clientEvents.length*.15),observedValue:clientEvents.length,sourceIds:clientEvents.slice(0,12).map(x=>String(x.id))});
  if(clientCommunications.length)relEvidence.push({signal:"recorded_communications",description:`${clientCommunications.length} communication record(s) are linked to this client.`,likelihoodRatio:1+Math.min(.8,clientCommunications.length*.1),observedValue:clientCommunications.length,sourceIds:clientCommunications.slice(0,12).map(x=>String(x.id))});
  if(completed.length)relEvidence.push({signal:"completed_delivery_history",description:`${completed.length} linked project(s) are completed.`,likelihoodRatio:1.35,observedValue:completed.length,sourceIds:completed.map(x=>String(x.id))});
  if(overdue.length)relEvidence.push({signal:"unresolved_commitments",description:`${overdue.length} linked task(s) remain overdue.`,likelihoodRatio:.65,observedValue:overdue.length,sourceIds:overdue.map(x=>String(x.id))});
  const rel=estimate("client",String(client.id),"relationship_strength",.5,relEvidence);probabilities.push(rel);relationship.push(rel.updated);
 }
 for(const project of projects){
  if(!["planned","active","on_hold"].includes(String(project.status)))continue;
  const linked=tasks.filter(t=>t.project_id===project.id);const blocked=linked.filter(t=>t.status==="blocked");const overdue=linked.filter(t=>!["completed","cancelled"].includes(String(t.status))&&Number.isFinite(time(t.due_at))&&time(t.due_at)<nowMs);
  const idle=daysSince(project.last_progress_at??project.updated_at,nowMs);const evidence:ProbabilityEvidence[]=[];
  if(project.status==="on_hold")evidence.push({signal:"project_on_hold",description:"Project is explicitly marked on hold.",likelihoodRatio:3,observedValue:project.status,sourceIds:[String(project.id)]});
  if(Number.isFinite(time(project.due_at))&&time(project.due_at)<nowMs)evidence.push({signal:"project_deadline_passed",description:"Recorded project due date has passed.",likelihoodRatio:3.2,observedValue:project.due_at,sourceIds:[String(project.id)]});
  if(idle!==null&&idle>=thresholds.stalledProjectDays)evidence.push({signal:"progress_staleness",description:`No progress recorded for ${idle} days.`,likelihoodRatio:idle>=21?2.8:1.8,observedValue:project.last_progress_at??project.updated_at,sourceIds:[String(project.id)]});
  if(blocked.length)evidence.push({signal:"blocked_dependencies",description:`${blocked.length} linked task(s) are blocked.`,likelihoodRatio:1.7,observedValue:blocked.length,sourceIds:blocked.map(x=>String(x.id))});
  if(overdue.length)evidence.push({signal:"overdue_project_tasks",description:`${overdue.length} linked task(s) are overdue.`,likelihoodRatio:1.45,observedValue:overdue.length,sourceIds:overdue.map(x=>String(x.id))});
  const projectCommunications=communications.filter(m=>m.project_id===project.id);const latestProjectCommunication=projectCommunications.map(m=>m.occurred_at).filter((x):x is string=>typeof x==="string").sort((a,b)=>time(b)-time(a))[0];const communicationAge=daysSince(latestProjectCommunication,nowMs);if(communicationAge!==null&&communicationAge<=7)evidence.push({signal:"recent_project_communications",description:"Recent project communications are recorded; this indicates activity, not verified delivery progress.",likelihoodRatio:.9,observedValue:latestProjectCommunication,sourceIds:projectCommunications.slice(0,8).map(x=>String(x.id))});
  const p=estimate("project",String(project.id),"project_delay",.15,evidence);probabilities.push(p);projectDelay.push(p.updated);
 }
 for(const task of tasks){
  if(["completed","cancelled"].includes(String(task.status)))continue;
  const evidence:ProbabilityEvidence[]=[];const due=time(task.due_at);
  if(Number.isFinite(due)&&due<nowMs)evidence.push({signal:"task_overdue",description:`Task is ${Math.floor((nowMs-due)/86400000)} day(s) past due.`,likelihoodRatio:.35,observedValue:task.due_at,sourceIds:[String(task.id)]});
  if(task.status==="blocked")evidence.push({signal:"task_blocked",description:"Task is explicitly marked blocked.",likelihoodRatio:.28,observedValue:task.status,sourceIds:[String(task.id)]});
  if(task.status==="in_progress")evidence.push({signal:"task_in_progress",description:"Task is marked in progress.",likelihoodRatio:1.45,observedValue:task.status,sourceIds:[String(task.id)]});
  if(task.priority==="urgent"||task.priority==="high")evidence.push({signal:"high_priority_commitment",description:"Task has high or urgent priority.",likelihoodRatio:.85,observedValue:task.priority,sourceIds:[String(task.id)]});
  const p=estimate("task",String(task.id),"task_completion",.72,evidence);probabilities.push(p);taskCompletion.push(p.updated);
 }
 for(const opportunity of opportunities){
  if(["won","lost","dormant"].includes(String(opportunity.stage)))continue;
  const evidence:ProbabilityEvidence[]=[];const stage=String(opportunity.stage);
  const stageLR:Record<string,number>={identified:1,qualified:1.35,proposal:2.1,negotiation:3.1};
  if(stageLR[stage]&&stage!=="identified")evidence.push({signal:"pipeline_stage",description:`Opportunity is in the ${stage} stage.`,likelihoodRatio:stageLR[stage],observedValue:stage,sourceIds:[String(opportunity.id)]});
  const follow=time(opportunity.next_follow_up_at);
  if(!Number.isFinite(follow))evidence.push({signal:"missing_follow_up",description:"No next follow-up date is recorded.",likelihoodRatio:.62,observedValue:null,sourceIds:[String(opportunity.id)]});
  else if(follow<nowMs)evidence.push({signal:"follow_up_overdue",description:"The recorded next follow-up date has passed.",likelihoodRatio:.55,observedValue:opportunity.next_follow_up_at,sourceIds:[String(opportunity.id)]});
  const idle=daysSince(opportunity.last_activity_at??opportunity.updated_at,nowMs);
  if(idle!==null&&idle>=14)evidence.push({signal:"opportunity_inactivity",description:`No activity recorded for ${idle} days.`,likelihoodRatio:idle>=30?.55:.75,observedValue:opportunity.last_activity_at??opportunity.updated_at,sourceIds:[String(opportunity.id)]});
  if(opportunity.client_id){const rel=probabilities.find(x=>x.entityType==="client"&&x.entityId===String(opportunity.client_id)&&x.metric==="relationship_strength");if(rel)evidence.push({signal:"client_relationship_context",description:`Linked client relationship estimate is ${Math.round(rel.updated*100)}%.`,likelihoodRatio:rel.updated>=.7?1.25:rel.updated<=.3?.75:1,observedValue:rel.updated,sourceIds:[String(opportunity.client_id)]});}
  const opportunityCommunications=communications.filter(m=>m.opportunity_id===opportunity.id||(opportunity.client_id&&m.client_id===opportunity.client_id));const latestOpportunityCommunication=opportunityCommunications.map(m=>m.occurred_at).filter((x):x is string=>typeof x==="string").sort((a,b)=>time(b)-time(a))[0];const communicationIdle=daysSince(latestOpportunityCommunication,nowMs);if(communicationIdle!==null)evidence.push({signal:"opportunity_communication_recency",description:`Latest linked communication was ${communicationIdle} day(s) ago.`,likelihoodRatio:communicationIdle<=7?1.35:communicationIdle<=21?1.05:communicationIdle>=45?.7:.85,observedValue:latestOpportunityCommunication,sourceIds:opportunityCommunications.slice(0,8).map(x=>String(x.id))});
  const p=estimate("opportunity",String(opportunity.id),"opportunity_conversion",.25,evidence);probabilities.push(p);opportunityConversion.push(p.updated);
 }
 const dimensions={client:dimension(clientChurn,false),project:dimension(projectDelay,false),opportunity:dimension(opportunityConversion,true),task:dimension(taskCompletion,true),relationship:dimension(relationship,true)};
 const available=Object.values(dimensions).filter(x=>x.score!==null).map(x=>x.score as number);
 return{overall:available.length?Math.round(available.reduce((a,b)=>a+b,0)/available.length):null,dimensions,probabilities,modelVersion:"bayes-rules-v1",calibration:"heuristic-priors-and-likelihood-ratios"};
}

export type ProbabilityEstimateRecord={id:string;organization_id:string;entity_type:string;entity_id:string;metric:string;updated_probability:number|string;created_at:string};
export type ProbabilityOutcomeRecord={organization_id:string;probability_estimate_id:string;entity_type:string;entity_id:string;metric:string;predicted_probability:number;observed_outcome:boolean;brier_score:number;evaluation_method:string;source_status:string|null;observed_at:string;evaluated_at:string};
export function evaluateProbabilityOutcomes(estimates:ProbabilityEstimateRecord[],memory:unknown,now=new Date()):ProbabilityOutcomeRecord[]{
 const snapshot=memory as Record<string,unknown>;const byType:Record<string,Map<string,Record<string,unknown>>>={client:new Map(rows(snapshot.clients).map(entity=>[String(entity.id),entity])),project:new Map(rows(snapshot.projects).map(entity=>[String(entity.id),entity])),task:new Map(rows(snapshot.tasks).map(entity=>[String(entity.id),entity])),opportunity:new Map(rows(snapshot.opportunities).map(entity=>[String(entity.id),entity]))};
 const nowMs=now.getTime(),evaluatedAt=now.toISOString(),results:ProbabilityOutcomeRecord[]=[];
 for(const estimate of estimates){
  const entityType=String(estimate.entity_type),metric=String(estimate.metric),entity=byType[entityType]?.get(String(estimate.entity_id));
  if(!entity)continue;
  const predicted=Number(estimate.updated_probability),predictedAt=time(estimate.created_at);
  if(!Number.isFinite(predicted)||!Number.isFinite(predictedAt)||predictedAt<=0)continue;
  const status=String(entity.status??entity.stage??"").toLowerCase().replace(/[\s-]+/g,"_");
  const updatedAt=time(entity.updated_at),dueAt=time(entity.due_at);
  let observed:boolean|null=null,observedAt:number|null=null,method="";
  if(metric==="task_completion"){
   const horizon=predictedAt+14*86400000;
   if(status==="completed"){const completedAt=time(entity.completed_at??entity.updated_at);if(completedAt>predictedAt){observed=completedAt<=horizon;observedAt=completedAt;method=observed?"completed_within_14d":"completed_after_14d";}}
   else if(["cancelled","canceled"].includes(status)&&updatedAt>predictedAt){observed=false;observedAt=updatedAt;method="task_cancelled";}
   else if(nowMs>=horizon){observed=false;observedAt=horizon;method="not_completed_within_14d";}
  }else if(metric==="project_delay"){
   if(Number.isFinite(dueAt)&&dueAt>predictedAt){
    if(["delayed","blocked"].includes(status)&&updatedAt>predictedAt){observed=true;observedAt=updatedAt;method="explicit_project_delay";}
    else if(["completed","done","closed"].includes(status)&&updatedAt>predictedAt){observed=updatedAt>dueAt;observedAt=updatedAt;method="completion_vs_due_date";}
    else if(nowMs>=dueAt+14*86400000&&!["completed","done","closed","cancelled","canceled"].includes(status)){observed=true;observedAt=dueAt+14*86400000;method="still_open_14d_after_due_date";}
   }
  }else if(metric==="opportunity_conversion"){
   if(["won","closed_won","closedwon"].includes(status)&&updatedAt>predictedAt){observed=true;observedAt=updatedAt;method="opportunity_won";}
   else if(["lost","closed_lost","closedlost"].includes(status)&&updatedAt>predictedAt){observed=false;observedAt=updatedAt;method="opportunity_lost";}
  }else if(metric==="client_churn"){
   if(["inactive","churned","lost"].includes(status)&&updatedAt>predictedAt){observed=true;observedAt=updatedAt;method="client_churned";}
   else if(["active","current","retained"].includes(status)&&nowMs>=predictedAt+30*86400000){observed=false;observedAt=predictedAt+30*86400000;method="retained_30d";}
  }
  if(observed===null||observedAt===null)continue;
  const actual=observed?1:0;
  results.push({organization_id:estimate.organization_id,probability_estimate_id:estimate.id,entity_type:entityType,entity_id:estimate.entity_id,metric,predicted_probability:predicted,observed_outcome:observed,brier_score:Number(((predicted-actual)**2).toFixed(6)),evaluation_method:method,source_status:status||null,observed_at:new Date(observedAt).toISOString(),evaluated_at:evaluatedAt});
 }
 return results;
}
