import { deriveLearningProfile, getReviewPreferenceAdjustment } from "./learning.js";
import { isCustomerActivityType } from "./activity-evidence.js";

// NODUS Sales Agent — deterministic, evidence-backed sales operations core.
// Proposes work only. It never sends messages, changes prices, or commits a deal.
const ACTIVE = new Set(["new","qualified","contacted","pilot","proposal","negotiation"]);
const CLOSED = new Set(["won","lost","closed_won","closed_lost"]);
const DAY = 86400000;
function iso(value){if(!value)return null;const n=Date.parse(value);return Number.isFinite(n)?new Date(n).toISOString():null;}
function stableKey(parts){return parts.map(x=>String(x??"").replace(/[^a-zA-Z0-9_-]/g,"_")).join(":").slice(0,240);}
export function analyzeSalesPipeline({leads=[],activities=[],now=new Date(),tenantId=null,policy={},feedback=[]}={}){
 const at=now instanceof Date?now:new Date(now);if(!Number.isFinite(at.getTime()))throw new Error("A valid analysis timestamp is required.");
 if(!Array.isArray(leads)||!Array.isArray(activities))throw new Error("leads and activities must be arrays.");
 const learning=tenantId?deriveLearningProfile(feedback,{tenantId,now:at}):null;
 const activityByLead=new Map();for(const e of activities){if(!e?.lead_id||!isCustomerActivityType(e.activity_type))continue;const a=activityByLead.get(String(e.lead_id))||[];a.push(e);activityByLead.set(String(e.lead_id),a);}
 const seen=new Set(),proposals=[],leadReviews=[];
 for(const lead of leads){const id=String(lead?.id||"").trim();if(!id||seen.has(id))continue;seen.add(id);
  const stage=String(lead.stage||lead.status||"new").toLowerCase();if(CLOSED.has(stage)||!ACTIVE.has(stage))continue;
  const events=activityByLead.get(id)||[];
  // updated_at is an administrative mutation timestamp, not evidence of buyer contact.
  // Use actual contact records; for never-contacted leads, creation is the fallback clock.
  const timestamps=[lead.last_contacted_at,lead.created_at,...events.map(x=>x.created_at)].map(Date.parse).filter(Number.isFinite).sort((a,b)=>b-a);
  const lastActivity=timestamps[0]??null;const lastActivityDays=lastActivity===null?null:Math.max(0,Math.floor((at.getTime()-lastActivity)/DAY));const nextAt=iso(lead.next_follow_up_at);const overdueDays=nextAt?Math.floor((at.getTime()-Date.parse(nextAt))/DAY):null;
  const missingNextStep=!nextAt&&!lead.next_action;const staleDays=Number(policy.stale_after_days)>0?Number(policy.stale_after_days):7;const stale=lastActivityDays!==null&&lastActivityDays>=staleDays;const due=overdueDays!==null&&overdueDays>=0;
  const evidence=[];if(due)evidence.push({field:"next_follow_up_at",value:nextAt,finding:"follow_up_overdue",days:overdueDays});if(stale)evidence.push({field:"last_customer_activity",value:lastActivity?new Date(lastActivity).toISOString():null,finding:"no_recent_customer_activity",days:lastActivityDays});if(missingNextStep)evidence.push({field:"next_action",value:null,finding:"next_step_missing"});
  const urgency=due?Math.min(40,25+overdueDays):0;const inactivity=stale?Math.min(25,10+Math.max(0,lastActivityDays-staleDays)):0;const stageWeight=({negotiation:20,proposal:16,pilot:14,qualified:10,contacted:7,new:5})[stage]||0;const baseScore=Math.min(100,urgency+inactivity+stageWeight+(missingNextStep?10:0));
  const findingType=due?"overdue_follow_up":stale?"no_recent_customer_activity":"missing_next_step";
  const learningAdjustment=learning?getReviewPreferenceAdjustment(learning,findingType):0;
  const score=Math.max(0,Math.min(100,baseScore+learningAdjustment));
  const raw=Number(lead.deal_value),valueKnown=Number.isFinite(raw)&&raw>0&&!!lead.currency;
  leadReviews.push({lead_id:id,name:String(lead.name||lead.contact_name||"").slice(0,120),company:String(lead.company||"").slice(0,120),stage,priority_score:score,base_priority_score:baseScore,review_preference_adjustment:learningAdjustment,last_activity_days:lastActivityDays,follow_up_overdue_days:due?overdueDays:null,deal_value:valueKnown?raw:null,currency:valueKnown?String(lead.currency).toUpperCase():null,evidence});
  if(due||stale||missingNextStep){const reason=due?"overdue_follow_up":stale?"no_recent_customer_activity":"missing_next_step";const name=String(lead.company||lead.name||id);const title=(due?"Review overdue follow-up: ":stale?"Review opportunity with no recent recorded customer activity: ":"Set next step: ")+name;
   proposals.push({id:stableKey(["sales",id,reason,nextAt||"none"]),tenant_id:tenantId,lead_id:id,type:"sales.follow_up_review",reason,priority_score:score,base_priority_score:baseScore,review_preference_adjustment:learningAdjustment,learning_basis:learning?.profile?.[reason]||null,title,description:due?"The recorded follow-up date ("+nextAt+") has passed by "+overdueDays+" day(s). Review the latest customer context before contacting them.":stale?"No qualifying customer interaction is recorded within the last "+staleDays+" days. This is a record-keeping signal, not evidence of buyer disinterest. Confirm whether contact occurred outside NODUS before deciding on outreach.":"No next action or follow-up date is recorded. Assign a concrete next step before the opportunity is left unattended.",suggested_message:null,message_suppression_reason:"Customer-facing drafts are disabled. Verify customer context and communication permissions before outreach.",evidence,requires_human_approval:true,execution:"internal_task_only",idempotency_key:stableKey([tenantId||"tenant",id,reason,nextAt||"none"])});
  }
 }
 proposals.sort((a,b)=>b.priority_score-a.priority_score||a.lead_id.localeCompare(b.lead_id));leadReviews.sort((a,b)=>b.priority_score-a.priority_score||a.lead_id.localeCompare(b.lead_id));
 return {generated_at:at.toISOString(),tenant_id:tenantId,summary:{leads_received:leads.length,active_leads_reviewed:leadReviews.length,proposals:proposals.length,overdue_follow_ups:leadReviews.filter(x=>x.follow_up_overdue_days!==null).length,stale_deals:leadReviews.filter(x=>x.evidence.some(e=>e.finding==="no_recent_customer_activity")).length,no_recent_customer_activity:leadReviews.filter(x=>x.evidence.some(e=>e.finding==="no_recent_customer_activity")).length,missing_next_steps:leadReviews.filter(x=>x.evidence.some(e=>e.finding==="next_step_missing")).length},proposals,lead_reviews:leadReviews,learning:{enabled:Object.keys(learning?.profile||{}).length>0,feedback_types_observed:Object.keys(learning?.profile||{}).length,method:"bounded operator-feedback adaptation",profile:learning?.profile||{},changes_evidence_confidence:false,changes_business_facts:false},autonomy:{performed_external_actions:false,permitted_without_approval:["read_pipeline","calculate_priorities","create_internal_task_if_policy_allows"],approval_required:["send_customer_message","change_deal_stage","change_price","issue_discount","make_commitment","close_deal"]}};
}
