const DAY=86400000;
export const ACTIVE_TASKS=new Set(["open","in_progress","blocked"]);
export const ACTIVE_PROJECTS=new Set(["planned","active","blocked"]);
export const ACTIVE_OPPORTUNITIES=new Set(["new","qualified","proposal","negotiation"]);
export function elapsedDays(value,now){const time=Date.parse(value||"");return Number.isFinite(time)?Math.floor((Date.parse(now)-time)/DAY):null;}
export function daysUntil(value,now){const time=Date.parse(value||"");return Number.isFinite(time)?Math.ceil((time-Date.parse(now))/DAY):null;}
export function makeFinding(category,type,row,title,rationale,nextAction,score,evidence){
 return{fingerprint:[category,type,row.id].join(":"),reasoning_origin:"deterministic-rule",category,source_type:type,source_id:row.id,title,rationale,next_action:nextAction,priority_score:Math.max(0,Math.min(100,Math.round(score))),evidence};
}
