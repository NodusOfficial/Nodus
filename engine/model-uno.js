// NODUS Model UNO — deterministic, domain-specialised operational intelligence.
// This is an explicit, inspectable rules-and-evidence system. It does not call an LLM.
// It makes bounded inferences from supplied text/records and labels missing information.
const COMMITMENT_TERMS = /\b(promis(?:e|ed|es)|commit(?:ted|ment)?|must|due|deadline|follow[ -]?up|send|deliver|submit|renew|collect|pay(?:ment)?|invoice|approve|resolve|complete|schedule|confirm|respond|reply|provide)\b/i;
const MONEY_RE = /(?:₹|\$|€|£|USD\s?|INR\s?|EUR\s?|GBP\s?)\s?([\d,]+(?:\.\d{1,2})?)/i;
const DATE_PATTERNS = [
  {re:/\b(today)\b/i,kind:"relative",days:0},
  {re:/\b(tomorrow)\b/i,kind:"relative",days:1},
  {re:/\b(in\s+(\d+)\s+days?)\b/i,kind:"days"},
  {re:/\b(by|before|on)\s+(\d{4}-\d{2}-\d{2})\b/i,kind:"iso"},
  {re:/\b(by|before|on)\s+(\d{1,2})\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i,kind:"month"}
];
const MONTHS={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
const clean=s=>String(s??"").replace(/\s+/g," ").trim();
const stableId=s=>{let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return "uno-"+(h>>>0).toString(16)};
function parseDate(sentence,now){
  for(const p of DATE_PATTERNS){const m=sentence.match(p.re);if(!m)continue;
    if(p.kind==="relative")return new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()+p.days)).toISOString().slice(0,10);
    if(p.kind==="days")return new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()+Number(m[2]))).toISOString().slice(0,10);
    if(p.kind==="iso")return m[2];
    if(p.kind==="month"){const month=MONTHS[m[3].slice(0,3).toLowerCase()];let year=now.getUTCFullYear();let d=new Date(Date.UTC(year,month,Number(m[2])));if(d<new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate())))d=new Date(Date.UTC(year+1,month,Number(m[2])));return d.toISOString().slice(0,10)}
  }
  return null;
}
function extractOwner(s){
  const m=s.match(/\b(?:owner|assigned to|responsible(?: owner)?|担当)\s*[:=]?\s*([A-Z][\p{L}'-]+(?:\s+[A-Z][\p{L}'-]+){0,2})/u);
  return m?clean(m[1]):null;
}
function classify(s){
  if(/invoice|collect|payment|pay\b|receivable/i.test(s))return "collection";
  if(/renew|renewal/i.test(s))return "renewal";
  if(/proposal|quotation|quote/i.test(s))return "proposal";
  if(/deliver|shipment|dispatch/i.test(s))return "delivery";
  if(/meeting|call|respond|reply|follow[ -]?up/i.test(s))return "customer_follow_up";
  if(/project|milestone|complete|resolve/i.test(s))return "milestone";
  return "business_obligation";
}
function urgency(due,now){
  if(!due)return {level:"unknown",score:35,reason:"No explicit deadline was found."};
  const today=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate());
  const days=Math.ceil((Date.parse(due+"T00:00:00Z")-today)/86400000);
  if(days<0)return {level:"overdue",score:95,reason:"The stated deadline has passed."};
  if(days===0)return {level:"due_today",score:90,reason:"The stated deadline is today."};
  if(days<=2)return {level:"imminent",score:80,reason:"The stated deadline is within two days."};
  if(days<=7)return {level:"upcoming",score:65,reason:"The stated deadline is within seven days."};
  return {level:"scheduled",score:35,reason:"The stated deadline is more than seven days away."};
}
function parseSentence(sentence,index,now){
  if(!COMMITMENT_TERMS.test(sentence))return null;
  const due=parseDate(sentence,now), owner=extractOwner(sentence), money=sentence.match(MONEY_RE);
  const explicitVerb=/\b(promis(?:e|ed|es)|commit(?:ted|ment)?|must|due|deadline)\b/i.test(sentence);
  const risk=urgency(due,now);
  const missing=[];
  if(!owner)missing.push("owner");
  if(!due)missing.push("deadline");
  const confidence=Math.min(.96,.48+(explicitVerb ? 0.2 : 0)+(due ? 0.18 : 0)+(owner ? 0.1 : 0)+(money ? 0.1 : 0));
  const title=sentence.length>110?sentence.slice(0,107)+"…":sentence;
  const value=money?Number(money[1].replace(/,/g,"")):null;
  return {id:stableId(index+":"+sentence),title,kind:classify(sentence),status:"open",owner,due_date:due,value,source:{type:"supplied_text",index,snippet:sentence},confidence,risk:{level:missing.length&&risk.score<60?"incomplete":risk.level,score:Math.max(risk.score,missing.length?55:0),reason:[risk.reason,...missing.map(x=>"No "+x+" was identified.")].join(" ")},missing_fields:missing};
}
export function analyzeBusinessReality(input,{now=new Date()}={}){
  const text=typeof input==="string"?input:clean(input?.text??input?.notes??"");
  if(!text) return {status:"insufficient_input",engine:"NODUS Model UNO",version:"0.1.0",reason:"Supply business notes or structured records.",commitments:[],risks:[],opportunities:[],metrics:{source_sentences:0,commitments:0}};
  const sentences=text.split(/(?<=[.!?])\s+|\n+/).map(clean).filter(Boolean);
  const commitments=sentences.map((s,i)=>parseSentence(s,i,now)).filter(Boolean);
  const risks=commitments.filter(c=>c.risk.score>=65||c.missing_fields.length).sort((a,b)=>b.risk.score-a.risk.score);
  const opportunities=[];
  const overdue=commitments.filter(c=>c.risk.level==="overdue").length;
  const missingOwners=commitments.filter(c=>c.missing_fields.includes("owner")).length;
  const missingDates=commitments.filter(c=>c.missing_fields.includes("deadline")).length;
  const actions=risks.slice(0,5).map(c=>({type:"internal_review",commitment_id:c.id,action:c.owner?"Review status with "+c.owner:"Assign an accountable owner and confirm the deadline",requires_human_confirmation:true}));
  return {status:"analysed",engine:"NODUS Model UNO",version:"0.1.0",method:"deterministic_domain_rules",external_models_used:false,source:{type:"user_supplied_text",sentence_count:sentences.length},commitments,risks,opportunities,actions,metrics:{source_sentences:sentences.length,commitments:commitments.length,overdue,missing_owners:missingOwners,missing_deadlines:missingDates},limitations:["Only explicit wording and dates are extracted; implied commitments may be missed.","Owner extraction requires an explicit owner or assigned-to label.","No external business systems were read or changed.","No outcome learning is claimed from this single analysis."]};
}
export function runModelUnoCycle(records=[],{now=new Date()}={}){
  const list=Array.isArray(records)?records:[];
  const analyses=list.map((record,index)=>({record_id:String(record?.id??index),analysis:analyzeBusinessReality(record,{now})}));
  const commitments=analyses.flatMap(x=>x.analysis.commitments.map(c=>({...c,record_id:x.record_id})));
  const risks=commitments.filter(c=>c.risk.score>=65||c.missing_fields.length).sort((a,b)=>b.risk.score-a.risk.score);
  return {engine:"NODUS Model UNO",version:"0.1.0",status:"cycle_completed",external_models_used:false,records_reviewed:list.length,commitments,risks,generated_at:now.toISOString(),execution:{external_actions:0,internal_actions_proposed:risks.length,verified_external_outcomes:0},limitations:["This cycle analyses only the records passed to it.","A scheduled trigger and durable source connector are required for continuous autonomous operation."]};
}
