const text=(value,max=600)=>typeof value==='string'?value.trim().slice(0,max):'';
const list=(value,limit=12)=>Array.isArray(value)?value.slice(0,limit).filter(x=>x&&typeof x==='object'&&!Array.isArray(x)):[];
export function normaliseSalesAgentAdvice(value,deterministicMetrics){
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Sales agent advice must be a JSON object.');
 if(typeof value.executive_summary!=='string'||!Array.isArray(value.qualification_gaps)||!Array.isArray(value.priority_actions)||!Array.isArray(value.draft_follow_ups)||!Array.isArray(value.risks))throw new Error('Sales agent advice does not match the required output contract.');
 const qualification_gaps=list(value.qualification_gaps).map(x=>({lead_id:text(x.lead_id,100),missing:text(x.missing,240),why:text(x.why,500)})).filter(x=>x.missing||x.why);
 const priority_actions=list(value.priority_actions).map(x=>({lead_id:text(x.lead_id,100),action:text(x.action,300),rationale:text(x.rationale,600),owner:text(x.owner,100),requires_approval:true})).filter(x=>x.action);
 const draft_follow_ups=list(value.draft_follow_ups).map(x=>({lead_id:text(x.lead_id,100),channel:text(x.channel,40),subject:text(x.subject,180),body:text(x.body,1600),evidence_used:(Array.isArray(x.evidence_used)?x.evidence_used.slice(0,8):[]).map(v=>text(v,240)).filter(Boolean),requires_approval:true})).filter(x=>x.body);
 const risks=list(value.risks).map(x=>({risk:text(x.risk,300),impact:text(x.impact,300),mitigation:text(x.mitigation,500)})).filter(x=>x.risk);
 return {executive_summary:text(value.executive_summary,1200),qualification_gaps,priority_actions,draft_follow_ups,risks,metrics:deterministicMetrics,advisory_only:true};
}
