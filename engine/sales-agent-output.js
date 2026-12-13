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
 return {
  executive_summary:text(value.executive_summary,1200),
  qualification_gaps,
  priority_actions,
  draft_follow_ups:[],
  drafts_suppressed:suppressedDraftCount,
  communication_policy:'customer_facing_drafts_disabled',
  risks,
  metrics:deterministicMetrics,
  advisory_only:true
 };
}
