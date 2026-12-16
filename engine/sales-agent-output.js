const text=(value,max=600)=>typeof value==='string'?value.trim().slice(0,max):'';
const list=(value,limit=12)=>Array.isArray(value)?value.slice(0,limit).filter(x=>x&&typeof x==='object'&&!Array.isArray(x)):[];
export function normaliseSalesAgentAdvice(value,deterministicMetrics,context={}){
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Sales agent advice must be a JSON object.');
 if(typeof value.executive_summary!=='string'||!Array.isArray(value.qualification_gaps)||!Array.isArray(value.priority_actions)||!Array.isArray(value.risks))throw new Error('Sales agent advice does not match the required output contract.');
 const allowedLeadIds=Array.isArray(context.leadIds)?new Set(context.leadIds.map(x=>String(x))):null;
 const validLead=id=>!id||!allowedLeadIds||allowedLeadIds.has(id);
 const qualification_gaps=list(value.qualification_gaps).map(x=>({lead_id:text(x.lead_id,100),missing:text(x.missing,240),why:text(x.why,500)})).filter(x=>(x.missing||x.why)&&validLead(x.lead_id));
 const priority_actions=list(value.priority_actions).map(x=>({lead_id:text(x.lead_id,100),action:text(x.action,300),rationale:text(x.rationale,600),owner:text(x.owner,100),requires_approval:true})).filter(x=>x.action&&validLead(x.lead_id));
 const suppressedDraftCount=list(value.draft_follow_ups).length;
 const risks=list(value.risks).map(x=>({risk:text(x.risk,300),impact:text(x.impact,300),mitigation:text(x.mitigation,500)})).filter(x=>x.risk);
 const sourceById=new Map((Array.isArray(context.publicObservations)?context.publicObservations:[]).map(item=>[String(item.id),item]));
 const memory_updates=list(value.memory_updates,8).map(item=>{
  const source_observation_id=text(item.source_observation_id,100);
  const source=sourceById.get(source_observation_id);
  const memory_key=text(item.memory_key,80).toLowerCase();
  const claim=text(item.claim,500);
  const evidence_excerpt=text(item.evidence_excerpt,500);
  const safeKey=/^[a-z0-9][a-z0-9._:-]{1,79}$/.test(memory_key);
  const evidenceMatches=Boolean(source&&evidence_excerpt.length>=24&&String(source.excerpt||"").includes(evidence_excerpt));
  if(!safeKey||!claim||!evidenceMatches)return null;
  return {source_observation_id,memory_key,claim,evidence_excerpt,source_url:text(source.source_url,2048),source_id:text(source.source_id,100)};
 }).filter(Boolean);
 return {
  executive_summary:text(value.executive_summary,1200),
  qualification_gaps,
  priority_actions,
  draft_follow_ups:[],
  drafts_suppressed:suppressedDraftCount,
  communication_policy:'customer_facing_drafts_disabled',
  risks,
  memory_updates,
  metrics:deterministicMetrics,
  advisory_only:true
 };
}
