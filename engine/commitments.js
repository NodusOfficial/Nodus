// Vishn AI Commitment Engine.
// Deterministic domain logic only: it never performs external actions or invents evidence.
export const COMMITMENT_STATUSES = Object.freeze([
  "created","observed","assigned","active","blocked","escalated","completed","verified","cancelled"
]);
const PRIORITIES = new Set(["low","normal","high","critical"]);
const RISKS = new Set(["unknown","low","medium","high","critical"]);
const SOURCES = new Set(["operator","email","crm","meeting","calendar","task","document","system"]);
const EVIDENCE_TYPES = new Set(["source","supporting","contradicting","completion","verification"]);
const TRANSITIONS = Object.freeze({
  created: new Set(["observed","assigned","active","cancelled"]),
  observed: new Set(["assigned","active","blocked","escalated","cancelled"]),
  assigned: new Set(["active","blocked","escalated","cancelled"]),
  active: new Set(["blocked","escalated","completed","cancelled"]),
  blocked: new Set(["active","escalated","cancelled"]),
  escalated: new Set(["active","blocked","completed","cancelled"]),
  completed: new Set(["active","verified","cancelled"]),
  verified: new Set(),
  cancelled: new Set()
});
const text = (v,max=2000) => typeof v === "string" ? v.trim().slice(0,max) : "";
const validDate = v => { if(!v)return ""; const n=Date.parse(v); if(!Number.isFinite(n))throw new Error("deadline must be a valid date."); return new Date(n).toISOString(); };

export function createCommitment(input={}, now=new Date()) {
  const title=text(input.title,180);
  if(!title) throw new Error("A commitment title is required.");
  const priority=text(input.priority||"normal",20);
  if(!PRIORITIES.has(priority)) throw new Error("Invalid commitment priority.");
  const source=text(input.source_type||"operator",20);
  if(!SOURCES.has(source)) throw new Error("Invalid commitment source type.");
  const amount=input.value_amount===null||input.value_amount===undefined||input.value_amount===""?null:Number(input.value_amount);
  if(amount!==null&&(!Number.isFinite(amount)||amount<0)) throw new Error("value_amount must be a non-negative finite number.");
  const confidence=input.confidence===undefined?0:Number(input.confidence);
  if(!Number.isFinite(confidence)||confidence<0||confidence>1) throw new Error("confidence must be between 0 and 1.");
  const timestamp=(now instanceof Date?now:new Date(now)).toISOString();
  return {
    id:text(input.id,80)||null,
    customer_id:text(input.customer_id,120),project_id:text(input.project_id,120),
    opportunity_id:text(input.opportunity_id,120),title,
    description:text(input.description,4000),owner:text(input.owner,180),
    priority,value_amount:amount,value_currency:text(input.value_currency,3).toUpperCase(),
    status:"created",deadline:validDate(input.deadline),confidence,
    risk_level:RISKS.has(input.risk_level)?input.risk_level:"unknown",
    source_type:source,source_ref:text(input.source_ref,500),
    outcome:"",created_at:timestamp,updated_at:timestamp,completed_at:"",verified_at:""
  };
}

export function normalizeCommitmentEvidence(input={}, now=new Date()) {
  const evidenceType=text(input.evidence_type||"source",24);
  const sourceType=text(input.source_type||"operator",20);
  const description=text(input.description,3000);
  if(!EVIDENCE_TYPES.has(evidenceType)) throw new Error("Invalid evidence type.");
  if(!SOURCES.has(sourceType)) throw new Error("Invalid evidence source type.");
  if(!description) throw new Error("Evidence description is required.");
  const observedAt=input.observed_at?validDate(input.observed_at):(now instanceof Date?now:new Date(now)).toISOString();
  return {id:text(input.id,80)||null,evidence_type:evidenceType,source_type:sourceType,
    source_ref:text(input.source_ref,500),description,observed_at:observedAt,
    created_at:(now instanceof Date?now:new Date(now)).toISOString()};
}

export function transitionCommitment(commitment, nextStatus, options={}) {
  if(!commitment||!COMMITMENT_STATUSES.includes(commitment.status)) throw new Error("A valid current commitment is required.");
  if(!COMMITMENT_STATUSES.includes(nextStatus)) throw new Error("Invalid commitment status.");
  if(!TRANSITIONS[commitment.status].has(nextStatus)) throw new Error("Transition not allowed: "+commitment.status+" -> "+nextStatus+".");
  const now=(options.now instanceof Date?options.now:new Date(options.now||Date.now())).toISOString();
  const evidence=Array.isArray(options.evidence)?options.evidence:[];
  if(nextStatus==="completed"&&!text(options.outcome,1000)) throw new Error("A completion outcome is required.");
  if(nextStatus==="verified"){
    if(commitment.status!=="completed") throw new Error("Only completed commitments can be verified.");
    if(!evidence.some(e=>e.evidence_type==="verification"||e.evidence_type==="completion"))
      throw new Error("Verification requires completion or verification evidence.");
    if(evidence.some(e=>e.evidence_type==="contradicting"))
      throw new Error("Contradicting evidence must be resolved before verification.");
  }
  return {...commitment,status:nextStatus,updated_at:now,
    outcome:nextStatus==="completed"?text(options.outcome,1000):commitment.outcome||"",
    completed_at:nextStatus==="completed"?now:commitment.completed_at||"",
    verified_at:nextStatus==="verified"?now:commitment.verified_at||""};
}

export function assessCommitment(commitment, evidence=[], now=new Date()) {
  const at=now instanceof Date?now:new Date(now);
  const deadline=commitment?.deadline?Date.parse(commitment.deadline):NaN;
  const open=!["verified","cancelled"].includes(commitment?.status);
  const overdue=open&&Number.isFinite(deadline)&&deadline<at.getTime();
  const contradictory=evidence.filter(e=>e.evidence_type==="contradicting").length;
  const sourceCount=evidence.filter(e=>["source","supporting"].includes(e.evidence_type)).length;
  const completionEvidence=evidence.some(e=>["completion","verification"].includes(e.evidence_type));
  let risk="unknown";
  if(contradictory>0||commitment?.status==="blocked") risk="high";
  else if(overdue||commitment?.status==="escalated") risk="critical";
  else if(open&&commitment?.priority==="critical") risk="high";
  else if(open&&commitment?.deadline) risk="medium";
  else if(sourceCount>0) risk="low";
  return {commitment_id:commitment?.id||null,overdue,days_overdue:overdue?Math.floor((at.getTime()-deadline)/86400000):0,
    evidence_count:evidence.length,supporting_evidence_count:sourceCount,
    contradicting_evidence_count:contradictory,has_completion_evidence:completionEvidence,
    evidence_sufficient:sourceCount>0||completionEvidence,risk_level:risk,
    confidence_ceiling:sourceCount===0?0:Math.min(0.95,0.5+sourceCount*0.1),
    requires_human_review:contradictory>0||overdue||["blocked","escalated"].includes(commitment?.status)};
}
