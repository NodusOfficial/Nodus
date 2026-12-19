import { isCustomerActivityType } from "./activity-evidence.js";

// Independent deterministic challenge and verification for sales recommendations.
// Confidence measures support for the stated operational condition, not deal conversion probability.
const CLOSED = new Set(["won","lost","closed_won","closed_lost"]);
const parseTime = value => { const n=Date.parse(value||""); return Number.isFinite(n)?n:null; };
const clean = value => typeof value==="string"?value.trim():"";

function latestTouch(lead,activities){
  const candidates=[];
  const direct=parseTime(lead.last_contacted_at);
  if(direct!==null)candidates.push({at:direct,source:"customer_sales_leads.last_contacted_at"});
  for(const activity of activities){
    if(String(activity.lead_id||"")!==String(lead.id))continue;
    if(!isCustomerActivityType(activity.activity_type))continue;
    const at=parseTime(activity.created_at);
    if(at!==null)candidates.push({at,source:"customer_sales_activities.created_at",activity_id:activity.id||null});
  }
  if(candidates.length)return candidates.sort((a,b)=>b.at-a.at)[0];
  const created=parseTime(lead.created_at);
  return created===null?null:{at:created,source:"customer_sales_leads.created_at_fallback"};
}

export function verifySalesProposals({proposals=[],leads=[],activities=[],now=new Date(),staleAfterDays=7}={}){
  const at=now instanceof Date?now:new Date(now);
  if(!Number.isFinite(at.getTime()))throw new Error("A valid verification timestamp is required.");
  if(!Array.isArray(proposals)||!Array.isArray(leads)||!Array.isArray(activities))throw new Error("Verification inputs must be arrays.");
  const byId=new Map(leads.map(lead=>[String(lead.id||""),lead]));
  const verified=[],rejected=[];
  for(const proposal of proposals){
    const lead=byId.get(String(proposal.lead_id||""));
    const stage=String(lead?.stage||lead?.status||"new").toLowerCase();
    const active=!!lead&&!CLOSED.has(stage);
    const evidence=Array.isArray(proposal.evidence)?proposal.evidence:[];
    let condition=false,challenge="",expectedOutcome="",observed={},confidence=0,sourceRefs=[];
    if(active&&proposal.reason==="overdue_follow_up"){
      const due=parseTime(lead.next_follow_up_at);
      condition=due!==null&&due<=at.getTime();
      challenge="Could a future follow-up date contradict this alert?";expectedOutcome="Reconfirm the buyer timeline and record the next committed follow-up.";
      observed={next_follow_up_at:lead.next_follow_up_at||null,overdue_days:due===null?null:Math.max(0,Math.floor((at.getTime()-due)/86400000))};
      confidence=condition?99:0;sourceRefs=["customer_sales_leads.next_follow_up_at"];
    }else if(active&&proposal.reason==="no_recent_customer_activity"){
      const touch=latestTouch(lead,activities),age=touch?Math.max(0,Math.floor((at.getTime()-touch.at)/86400000)):null;
      condition=age!==null&&age>=Math.max(1,Math.min(90,Number(staleAfterDays)||7));
      challenge="Could a customer interaction have occurred outside the records supplied to Vishn AI?";expectedOutcome="Confirm whether contact occurred outside Vishn AI. If no interaction occurred, verify that the opportunity is still active before deciding on a next step.";
      observed={last_customer_touch:touch?new Date(touch.at).toISOString():null,days_since_touch:age};
      confidence=condition?(touch.source.endsWith("_fallback")?80:95):0;sourceRefs=touch?[touch.source]:[];
      if(touch?.activity_id)sourceRefs.push("customer_sales_activities.id:"+touch.activity_id);
    }else if(active&&proposal.reason==="missing_next_step"){
      condition=!clean(lead.next_action)&&!clean(lead.next_follow_up_at);
      challenge="Is either a next action or a follow-up date already recorded?";expectedOutcome="Assign an accountable owner and a dated next action.";
      observed={next_action:clean(lead.next_action)||null,next_follow_up_at:clean(lead.next_follow_up_at)||null};
      confidence=condition?99:0;sourceRefs=["customer_sales_leads.next_action","customer_sales_leads.next_follow_up_at"];
    }
    const evidenceMatches=proposal.reason==="overdue_follow_up"
      ? evidence.some(item=>item?.finding==="follow_up_overdue"&&item.field==="next_follow_up_at"&&parseTime(item.value)===parseTime(lead?.next_follow_up_at))
      : proposal.reason==="no_recent_customer_activity"
        ? evidence.some(item=>item?.finding==="no_recent_customer_activity"&&item.field==="last_customer_activity"&&parseTime(item.value)===(observed.last_customer_touch?parseTime(observed.last_customer_touch):null))
        : proposal.reason==="missing_next_step"
          ? evidence.some(item=>item?.finding==="next_step_missing"&&item.field==="next_action"&&item.value===null)
          : false;
    const accepted=condition&&evidenceMatches&&sourceRefs.length>0;
    const result={
      ...proposal,
      verification:{
        status:accepted?"verified":"rejected",
        challenge,
        challenge_result:accepted?"No qualifying customer interaction appears in the supplied workspace records. This does not establish buyer disinterest or lost intent.":"The recommendation did not survive independent rule validation.",
        evidence:accepted?sourceRefs:[],
        observed:accepted?observed:{},
        expected_outcome:accepted?expectedOutcome:"",
        confidence_score:accepted?confidence:0,
        confidence_basis:"Deterministic evidence-confidence heuristic: direct date/absence checks score 99; observed customer-touch timestamps score 95; creation-date fallback scores 80. Not statistically calibrated and not a probability of winning the opportunity.",
        verified_at:at.toISOString()
      }
    };
    (accepted?verified:rejected).push(result);
  }
  return {
    verified,
    rejected,
    summary:{proposed:proposals.length,verified:verified.length,rejected:rejected.length,verification_rate_pct:proposals.length?Math.round(verified.length/proposals.length*1000)/10:0},
    policy:"Only recommendations that pass independent deterministic validation are published or converted into internal tasks."
  };
}
