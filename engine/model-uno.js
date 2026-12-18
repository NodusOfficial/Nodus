// NODUS Native Commitment Intelligence Engine
// Deterministic, domain-specific extraction. This is not a general-purpose language model.
// It identifies explicit obligations in supplied text, preserves source spans and uncertainty,
// and proposes internal review only. It never persists records or performs external actions.

const MAX_INPUT = 12000;
const MAX_SEGMENTS = 200;
const ACTION = /\b(?:send|sent|deliver(?:ed)?|submit(?:ted)?|collect(?:ed)?|pay|paid|settle(?:d)?|renew(?:ed|al)?|confirm(?:ed)?|resolve(?:d)?|approve(?:d|al)?|complete(?:d)?|schedule(?:d)?|respond(?:ed)?|reply|replied|follow[ -]?up|provide(?:d)?|prepare(?:d)?|revise(?:d)?|issue(?:d)?|return(?:ed)?|reconcile(?:d)?|publish(?:ed)?|sign(?:ed)?|filed?|dispatch(?:ed)?|ship(?:ped)?|install(?:ed)?|review(?:ed)?|blocked|pending)\b/i;
const SIGNAL = /\b(?:promis(?:e|ed|es)|committed\s+to|commitment\s+to|deadline|due\s+(?:by|on|today|tomorrow)|follow[ -]?up|invoice\s+(?:payment|collection)|renewal\s+(?:due|by|before))\b/i;
const ACTION_WITH_MODAL = /\b(?:must|will|shall|needs?\s+to|has\s+to|have\s+to|agreed\s+to|is\s+responsible\s+for)\s+(?:not\s+)?(?:send|deliver|submit|collect|pay|settle|renew|confirm|resolve|approve|complete|schedule|respond|reply|follow[ -]?up|provide|prepare|revise|issue|return|reconcile|publish|sign|file|dispatch|ship|install|review)\b/i;
const DOMAIN_OBJECT = /\b(?:invoice|payment|proposal|quotation|quote|estimate|delivery|shipment|milestone|contract|renewal|customer|client|order|meeting|report|document|email|message|project|follow[ -]?up|approval|purchase order|statement)\b/i;
const DOMAIN_OBLIGATION = /\b(?:invoice|payment|renewal|proposal|quotation|delivery|milestone|contract|order)\b.{0,80}\b(?:due|by|before|on|pending|awaiting|blocked|must|will|is|was|has been)\b|\b(?:due|pending|awaiting|blocked)\b.{0,80}\b(?:invoice|payment|renewal|proposal|quotation|delivery|milestone|contract|order)\b/i;
const MONTHS = {jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
const MONTH_RE = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const WEEKDAYS = ["sunday","monday","tuesday","wednesday","thursday","friday","saturday"];
const clean = value => String(value ?? "").replace(/\s+/g," ").trim();
const validDate = (year,month,day) => {
  const d = new Date(Date.UTC(year,month,day));
  return d.getUTCFullYear()===year && d.getUTCMonth()===month && d.getUTCDate()===day ? d.toISOString().slice(0,10) : null;
};
function dayStart(date,timeZone="UTC") { const parts=new Intl.DateTimeFormat("en-US",{timeZone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date); const value=Object.fromEntries(parts.map(part=>[part.type,part.value])); return Date.UTC(Number(value.year),Number(value.month)-1,Number(value.day)); }
function stableId(value) {
  let hash=2166136261;
  for (const char of value) { hash ^= char.charCodeAt(0); hash=Math.imul(hash,16777619); }
  return "commitment-"+(hash>>>0).toString(16).padStart(8,"0");
}
function segmentsOf(text) {
  const out=[];
  const re=/[^.!?\n;]+(?:[.!?]+(?=\s|$)|;|\n+|$)/g;
  for (const match of text.matchAll(re)) {
    const value=clean(match[0]);
    if(value) out.push({text:value,start:match.index,end:match.index+match[0].length});
    if(out.length>=MAX_SEGMENTS) break;
  }
  return out;
}
function parseDeadline(text, now, timeZone) {
  const lower=text.toLowerCase();
  const relative=lower.match(/\b(?:by|before|on|due(?:\s+date)?(?:\s+is)?)?\s*(today|tomorrow)\b/);
  if(relative) {
    const offset=relative[1]==="tomorrow"?1:0;
    const d=new Date(dayStart(now,timeZone)+offset*86400000);
    return {date:d.toISOString().slice(0,10),basis:relative[1]};
  }
  const inDays=lower.match(/\bin\s+(\d{1,3})\s+days?\b/);
  if(inDays) {
    const d=new Date(dayStart(now,timeZone)+Number(inDays[1])*86400000);
    return {date:d.toISOString().slice(0,10),basis:inDays[0]};
  }
  const iso=text.match(/\b(?:by|before|on|due(?:\s+date)?(?:\s+is)?)\s+(\d{4})-(\d{2})-(\d{2})\b/i);
  if(iso) {
    const date=validDate(Number(iso[1]),Number(iso[2])-1,Number(iso[3]));
    return date?{date,basis:iso[0]}:null;
  }
  const dmy=text.match(new RegExp("\\b(?:by|before|on)\\s+(\\d{1,2})\\s+("+MONTH_RE+")(?:\\s+(\\d{4}))?\\b","i"));
  const mdy=text.match(new RegExp("\\b(?:by|before|on)\\s+("+MONTH_RE+")\\s+(\\d{1,2})(?:,?\\s+(\\d{4}))?\\b","i"));
  if(dmy||mdy) {
    const match=dmy||mdy;
    const day=Number(dmy?match[1]:match[2]);
    const month=MONTHS[(dmy?match[2]:match[1]).slice(0,3).toLowerCase()];
    let year=Number(match[3]||new Date(dayStart(now,timeZone)).getUTCFullYear());
    let date=validDate(year,month,day);
    if(!date) return null;
    if(!match[3] && Date.parse(date+"T00:00:00Z")<dayStart(now,timeZone)) {
      year+=1;date=validDate(year,month,day);
    }
    return date?{date,basis:match[0]}:null;
  }
  const weekday=text.match(/\b(?:by|before|on|this|next)\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i);
  if(weekday) {
    const target=WEEKDAYS.indexOf(weekday[1].toLowerCase());
    const today=new Date(dayStart(now,timeZone)).getUTCDay();
    let delta=(target-today+7)%7;
    if(delta===0 && /next\s+/i.test(weekday[0])) delta=7;
    if(/next\s+/i.test(weekday[0]) && delta<7) delta+=7;
    const date=new Date(dayStart(now,timeZone)+delta*86400000);
    return {date:date.toISOString().slice(0,10),basis:weekday[0]};
  }
  // Numeric dates such as 04/05/2027 are deliberately left unresolved: locale is unknown.
  return null;
}
function extractOwner(text) {
  const match=text.match(/\b(?:owner|assigned\s+to|responsible(?:\s+owner)?|accountable\s+to)\s*[:=\-]?\s*([A-Z][\p{L}'-]+(?:\s+[A-Z][\p{L}'-]+){0,2})\b/ui);
  return match?clean(match[1]):null;
}
function extractValue(text) {
  const match=text.match(/(?:(₹|€|£|\$|INR\b|USD\b|EUR\b|GBP\b)\s*([\d,]+(?:\.\d{1,2})?)|([\d,]+(?:\.\d{1,2})?)\s*(INR\b|USD\b|EUR\b|GBP\b))/i);
  if(!match) return {amount:null,currency:null,currency_symbol:null};
  const amount=Number((match[2]||match[3]||"").replace(/,/g,""));
  if(!Number.isFinite(amount)) return {amount:null,currency:null,currency_symbol:null};
  const token=(match[1]||match[4]||"").toUpperCase();
  const currency=({ "₹":"INR","€":"EUR","£":"GBP","INR":"INR","USD":"USD","EUR":"EUR","GBP":"GBP" })[token]||null;
  return {amount,currency,currency_symbol:token==="$"?"$":null};
}
function classify(text) {
  if(/invoice|receivable|collect|collection|settle|payment|pay\b/i.test(text)) return "collection";
  if(/renew|renewal|retainer/i.test(text)) return "renewal";
  if(/proposal|quotation|quote|estimate/i.test(text)) return "proposal";
  if(/deliver|shipment|dispatch|ship\b|install/i.test(text)) return "delivery";
  if(/approve|approval|sign(?:ature)?|contract/i.test(text)) return "approval";
  if(/follow[ -]?up|respond|reply|meeting|call|confirm/i.test(text)) return "customer_follow_up";
  if(/project|milestone|complete|resolve|publish|file/i.test(text)) return "milestone";
  return "business_obligation";
}
function reportedStatus(text) {
  if(/\b(cancelled|canceled|withdrawn|no longer required|voided)\b/i.test(text)) return "reported_cancelled";
  if(/\b(blocked|waiting for|awaiting|pending approval|on hold)\b/i.test(text)) return "reported_blocked";
  if(/\b(already sent|has been sent|was delivered|delivered successfully|paid in full|payment received|approved and signed|completed successfully|resolved)\b/i.test(text) && !/\b(not|never|yet to)\b.{0,24}\b(sent|delivered|paid|approved|completed|resolved)\b/i.test(text)) return "reported_complete";
  return "open";
}
function urgency(deadline,status,now,timeZone) {
  if(status==="reported_cancelled"||status==="reported_complete") return "not_open";
  if(status==="reported_blocked") return "blocked";
  if(!deadline) return "unknown";
  const days=Math.ceil((Date.parse(deadline+"T00:00:00Z")-dayStart(now,timeZone))/86400000);
  if(days<0) return "overdue";
  if(days===0) return "due_today";
  if(days<=2) return "imminent";
  if(days<=7) return "upcoming";
  return "scheduled";
}
function parseSegment(segment,index,sourceId,now,timeZone) {
  const text=segment.text;
  const action=ACTION.test(text)||DOMAIN_OBLIGATION.test(text);
  const explicit=SIGNAL.test(text)||ACTION_WITH_MODAL.test(text)||DOMAIN_OBLIGATION.test(text)||(action&&DOMAIN_OBJECT.test(text));
  if(!explicit) return null;
  if(!action && !/\b(?:promise|promised|commitment|committed)\b/i.test(text)) return null;
  const deadline=parseDeadline(text,now,timeZone);
  const owner=extractOwner(text);
  const money=extractValue(text);
  const status=reportedStatus(text);
  const missing=[];
  if(!owner) missing.push("owner");
  if(!deadline) missing.push("deadline");
  const basis=[];
  if(/\b(promis(?:e|ed|es)|committed\s+to|commitment\s+to)\b/i.test(text)) basis.push("explicit_promise_or_commitment");
  if(ACTION_WITH_MODAL.test(text)||ACTION.test(text)) basis.push("explicit_action");
  if(deadline) basis.push("explicit_deadline");
  if(owner) basis.push("explicit_owner");
  if(money.amount!==null) basis.push("explicit_value");
  const confidence=owner&&deadline&&(basis.includes("explicit_promise_or_commitment")||basis.includes("explicit_action"))?"high":basis.length>=2?"moderate":"low";
  const risk=urgency(deadline?.date||null,status,now,timeZone);
  const priority=risk==="overdue"?"critical":risk==="blocked"||risk==="due_today"||risk==="imminent"?"high":risk==="upcoming"?"normal":risk==="scheduled"?"low":"review";
  const title=text.length>180?text.slice(0,177)+"…":text;
  return {
    id:stableId(sourceId+"|"+segment.start+"|"+text),
    title,kind:classify(text),status,reported_status:status,
    owner,deadline:deadline?.date||null,deadline_basis:deadline?.basis||null,
    value_amount:money.amount,currency:money.currency,currency_symbol:money.currency_symbol,
    priority,risk_level:risk,confidence,confidence_basis:basis,missing_fields:missing,
    source:{id:sourceId,type:"user_supplied_text",start:segment.start,end:segment.end,snippet:text,segment_index:index},
    required_action:missing.length?("Confirm "+missing.join(" and ")+" before treating this obligation as fully assigned."):"Review the current status and record the next accountable action.",
    requires_human_confirmation:true
  };
}
export function analyzeBusinessReality(input,{now=new Date(),sourceId="user-supplied",timeZone="UTC"}={}) {
  const text=typeof input==="string"?input:clean(input?.text??input?.notes??input?.input??"");
  const source=typeof input==="object"&&input?clean(input.source_id||sourceId):sourceId;
  if(!text) return {status:"insufficient_input",engine:"NODUS Native Commitment Intelligence",version:"1.0.0",external_model_calls:0,source:{id:source,time_zone:timeZone,characters:0,segments:0},commitments:[],risks:[],actions:[],metrics:{commitments:0,overdue:0,blocked:0,missing_owners:0,missing_deadlines:0},limitations:["No source material was supplied.","Relative dates use the supplied IANA timezone; UTC is used when omitted."]};
  if(text.length>MAX_INPUT) throw new Error("Input exceeds the 12,000 character limit.");
  const timestamp=now instanceof Date?now:new Date(now);
  if(!Number.isFinite(timestamp.getTime())) throw new Error("A valid analysis timestamp is required.");
  try { new Intl.DateTimeFormat("en-US",{timeZone}).format(timestamp); } catch { throw new Error("A valid IANA time zone is required."); }
  const segments=segmentsOf(text);
  const parsedSegments=segments.map((segment,index)=>({segment,index,candidate:parseSegment(segment,index,source,timestamp,timeZone),owner:extractOwner(segment.text)}));
  const commitments=parsedSegments.filter(item=>item.candidate).map(item=>item.candidate);
  for(const ownerItem of parsedSegments.filter(item=>item.owner&&!item.candidate)){
    const adjacent=parsedSegments.filter(item=>item.candidate&&Math.abs(item.index-ownerItem.index)===1);
    if(adjacent.length!==1) continue;
    const target=adjacent[0].candidate;
    if(target.owner) continue;
    target.owner=ownerItem.owner;
    target.confidence_basis.push("explicit_owner");
    target.missing_fields=target.missing_fields.filter(field=>field!=="owner");
    target.confidence=target.deadline&&(target.confidence_basis.includes("explicit_promise_or_commitment")||target.confidence_basis.includes("explicit_action"))?"high":target.confidence_basis.length>=2?"moderate":"low";
    target.owner_source={start:ownerItem.segment.start,end:ownerItem.segment.end,snippet:ownerItem.segment.text};
    target.source.start=Math.min(target.source.start,ownerItem.segment.start);
    target.source.end=Math.max(target.source.end,ownerItem.segment.end);
    target.source.snippet=text.slice(target.source.start,target.source.end).trim();
    target.required_action=target.missing_fields.length?("Confirm "+target.missing_fields.join(" and ")+" before treating this obligation as fully assigned."):"Review the current status and record the next accountable action.";
  }
  const risks=commitments.filter(item=>["overdue","blocked","due_today","imminent","unknown"].includes(item.risk_level)||item.missing_fields.length);
  const actions=risks.slice(0,10).map(item=>({commitment_id:item.id,action:item.required_action,reason:item.risk_level,requires_human_confirmation:true,source_ref:item.source}));
  const count=risk=>commitments.filter(item=>item.risk_level===risk).length;
  return {
    status:"analysed",engine:"NODUS Native Commitment Intelligence",version:"1.0.0",
    method:"deterministic_domain_rules",external_model_calls:0,
    source:{id:source,type:"user_supplied_text",time_zone:timeZone,characters:text.length,segments:segments.length},
    commitments,risks,actions,
    metrics:{commitments:commitments.length,overdue:count("overdue"),blocked:count("blocked"),due_today:count("due_today"),imminent:count("imminent"),missing_owners:commitments.filter(x=>x.missing_fields.includes("owner")).length,missing_deadlines:commitments.filter(x=>x.missing_fields.includes("deadline")).length},
    limitations:["Only explicit commitment and action language is extracted; implied obligations may be missed.","Owner extraction requires an explicit owner or assignment label.","Numeric dates with ambiguous locale are not interpreted.","A reported completion or cancellation is not independently verified.","No external systems were read or changed; candidates require operator review.","Relative dates use the supplied IANA timezone; UTC is used when omitted."]
  };
}
export function runModelUnoCycle(records=[],{now=new Date(),timeZone="UTC"}={}) {
  const list=Array.isArray(records)?records:[];
  const analyses=list.slice(0,100).map((record,index)=>{
    const id=clean(record?.id)||"record-"+index;
    const analysis=analyzeBusinessReality({text:record?.text??record?.notes??"",source_id:id},{now,sourceId:id,timeZone});
    return {record_id:id,status:analysis.status,commitments:analysis.commitments,metrics:analysis.metrics};
  });
  const commitments=analyses.flatMap(item=>item.commitments.map(candidate=>({...candidate,record_id:item.record_id})));
  const risks=commitments.filter(item=>["overdue","blocked","due_today","imminent","unknown"].includes(item.risk_level)||item.missing_fields.length);
  return {engine:"NODUS Native Commitment Intelligence",version:"1.0.0",status:"cycle_completed",external_model_calls:0,records_reviewed:analyses.length,commitments,risks,analyses,generated_at:(now instanceof Date?now:new Date(now)).toISOString(),execution:{external_actions:0,persistent_writes:0,operator_reviews_required:commitments.length},limitations:["This cycle analyses only the records supplied to it.","No external model, connector or business system was invoked.","Extracted candidates are not persisted commitments until an authorised operator confirms them."]};
}
