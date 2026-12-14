import type {Finding} from "@nodus/opportunity-engine";import type {RiskFinding} from "@nodus/risk-engine";
export type Candidate={findingId:string;findingType:string;title:string;rationale:string;suggestedAction:string;priority:"low"|"medium"|"high"|"urgent";priorityScore:number;sourceTable:string;sourceId:string;sourceField:string;observedValue:unknown;observedAt:string;ruleId:string;ruleThresholdDays?:number;businessValue?:number};
const baseScore={urgent:88,high:72,medium:54,low:34} as const;
function scorePriority(f:Finding|RiskFinding,now:Date):number{
 const urgency=baseScore[f.priority]??34;
 const observed=typeof f.observedValue==="string"?Date.parse(f.observedValue):Number.NaN;
 const ageBonus=Number.isFinite(observed)?Math.min(10,Math.floor(Math.max(0,now.getTime()-observed)/86400000/3)):0;
 const value=Number((f as Finding&{businessValue?:number}).businessValue??0);
 const valueBonus=Number.isFinite(value)&&value>0?Math.min(12,Math.floor(Math.log10(value+1)*3)):0;
 return Math.min(100,urgency+ageBonus+valueBonus);
}
export function buildRecommendations(findings:Array<Finding|RiskFinding>,now=new Date()):Candidate[]{
 return findings.map(f=>({...f,findingId:f.id,findingType:f.type,priorityScore:scorePriority(f,now)}))
  .sort((a,b)=>b.priorityScore-a.priorityScore||baseScore[b.priority]-baseScore[a.priority]||a.title.localeCompare(b.title));
}

export type OutcomeSignal={findingId:string;outcome:"accepted"|"rejected"|"ignored"|"completed";createdAt?:string};
const outcomeWeight:Record<OutcomeSignal["outcome"],number>={accepted:4,completed:8,rejected:-8,ignored:-2};
export function applyOutcomeLearning(candidates:Candidate[],outcomes:OutcomeSignal[]):Candidate[]{
 const latest=new Map<string,OutcomeSignal>();
 for(const outcome of outcomes){const previous=latest.get(outcome.findingId);if(!previous||!previous.createdAt||(outcome.createdAt&&outcome.createdAt>previous.createdAt))latest.set(outcome.findingId,outcome);}
 return candidates.map(candidate=>{const outcome=latest.get(candidate.findingId);if(!outcome)return candidate;return{...candidate,priorityScore:Math.max(0,Math.min(100,candidate.priorityScore+outcomeWeight[outcome.outcome]))};})
  .sort((a,b)=>b.priorityScore-a.priorityScore||a.title.localeCompare(b.title));
}
