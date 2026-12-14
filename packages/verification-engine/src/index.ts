import type {Candidate} from "@nodus/recommendation-engine";
export type EvidenceRow={id:string;organization_id:string;[key:string]:unknown};
export type EvidenceLoader=(table:string,id:string,organizationId:string)=>Promise<EvidenceRow|null>;
export type Verification={accepted:boolean;confidence:number;confidenceBasis:{sourceResolved:boolean;tenantMatched:boolean;fieldMatched:boolean;rulePresent:boolean;predicateMatched:boolean};reason:string;alternativeExplanation:string;source:EvidenceRow|null};
const allowed=new Set(["clients","projects","tasks","opportunities"]);
const terminalOpportunity=new Set(["won","lost","dormant"]);
const date=(value:unknown)=>typeof value==="string"?Date.parse(value):Number.NaN;
function assessRule(candidate:Candidate,source:EvidenceRow,now:Date){
 const id=String(candidate.ruleId);const nowMs=now.getTime();const age=(value:unknown)=>Number.isFinite(date(value))?Math.floor((nowMs-date(value))/86400000):null;
 switch(id){
  case "RISK_TASK_OVERDUE_V1":return source.status!== "completed"&&source.status!=="cancelled"&&Number.isFinite(date(source.due_at))&&date(source.due_at)<nowMs;
  case "RISK_CLIENT_INACTIVITY_V1":{const days=age(source.last_interaction_at);return["active","prospect"].includes(String(source.status))&&days!==null&&days>=(candidate.ruleThresholdDays??14);}
  case "RISK_PROJECT_STALLED_V1":{const days=age(source.last_progress_at??source.updated_at);return["active","on_hold"].includes(String(source.status))&&days!==null&&days>=(candidate.ruleThresholdDays??10);}
  case "OPP_FOLLOWUP_DUE_V1":return!terminalOpportunity.has(String(source.stage))&&Number.isFinite(date(source.next_follow_up_at))&&date(source.next_follow_up_at)<=nowMs;
  case "OPP_INACTIVITY_14D_V1":{const days=age(source.last_activity_at??source.created_at);return!terminalOpportunity.has(String(source.stage))&&days!==null&&days>=14;}
  case "OPP_EXPANSION_SIGNAL_V1":return!terminalOpportunity.has(String(source.stage))&&(source.opportunity_type==="expansion"||(typeof source.expansion_signal==="string"&&source.expansion_signal.trim().length>0));
  default:return false;
 }
}
function alternative(candidate:Candidate){
 switch(candidate.ruleId){
  case "RISK_TASK_OVERDUE_V1":return "The due date may be stale or the work may have been completed without the task status being updated. Current status and due date are checked again before publication.";
  case "RISK_CLIENT_INACTIVITY_V1":return "The client may have been contacted through channels not recorded here. This is missing recorded activity, not proof that the relationship is lost.";
  case "RISK_PROJECT_STALLED_V1":return "Work may be progressing outside the system. Missing progress updates do not, by themselves, prove a delivery delay.";
  case "OPP_FOLLOWUP_DUE_V1":return "The follow-up may already have happened but not been logged. This signal reflects the stored follow-up date and current pipeline stage.";
  case "OPP_INACTIVITY_14D_V1":return "Sales activity may be happening in disconnected email, phone or calendar systems. NODUS can only assess recorded activity.";
  case "OPP_EXPANSION_SIGNAL_V1":return "An expansion note may be exploratory rather than evidence of buyer intent. Review the source context before committing resources.";
  default:return "An unobserved explanation may exist. Review the underlying business record before acting.";
 }
}
const emptyBasis={sourceResolved:false,tenantMatched:false,fieldMatched:false,rulePresent:false,predicateMatched:false};
export async function verifyCandidate(candidate:Candidate,organizationId:string,load:EvidenceLoader,now=new Date()):Promise<Verification>{
 if(!allowed.has(candidate.sourceTable))return{accepted:false,confidence:0,confidenceBasis:emptyBasis,reason:"Source table is not permitted.",alternativeExplanation:alternative(candidate),source:null};
 const source=await load(candidate.sourceTable,candidate.sourceId,organizationId);
 if(!source)return{accepted:false,confidence:0,confidenceBasis:{...emptyBasis,rulePresent:true},reason:"Evidence source no longer exists or is inaccessible.",alternativeExplanation:alternative(candidate),source:null};
 const tenantMatched=source.organization_id===organizationId;
 const fieldMatched=Object.prototype.hasOwnProperty.call(source,candidate.sourceField)&&JSON.stringify(source[candidate.sourceField])===JSON.stringify(candidate.observedValue);
 const rulePresent=Boolean(candidate.ruleId&&candidate.rationale&&candidate.suggestedAction);
 const predicateMatched=tenantMatched&&rulePresent&&assessRule(candidate,source,now);
 const accepted=tenantMatched&&fieldMatched&&rulePresent&&predicateMatched;
 const confidence=accepted ? 0.85 : 0;
 const reason=accepted?"Current source record, tenant boundary, observed field and full rule predicate verified.":!tenantMatched?"Source record belongs to a different organization.":!fieldMatched?"Observed evidence changed since the finding was generated.":!predicateMatched?"The current source record no longer satisfies the finding rule.":"Finding failed the required verification contract.";
 return{accepted,confidence,confidenceBasis:{sourceResolved:true,tenantMatched,fieldMatched,rulePresent,predicateMatched},reason,alternativeExplanation:alternative(candidate),source};
}
