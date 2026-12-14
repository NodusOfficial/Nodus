import type {Finding} from "@nodus/opportunity-engine";import type {RiskFinding} from "@nodus/risk-engine";
export type PriorityBreakdown={impact:number;urgency:number;confidence:number;evidenceStrength:number;expectedOutcome:number;learningAdjustment:number;total:number};\nexport type Candidate={findingId:string;findingType:string;title:string;rationale:string;suggestedAction:string;priority:"low"|"medium"|"high"|"urgent";priorityScore:number;sourceTable:string;sourceId:string;sourceField:string;observedValue:unknown;observedAt:string;ruleId:string;ruleThresholdDays?:number;businessValue?:number;learningAdjustment?:number;priorityBreakdown?:PriorityBreakdown};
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
 return candidates.map(candidate=>{const outcome=latest.get(candidate.findingId);const adjustment=outcome?outcomeWeight[outcome.outcome]:0;return{...candidate,learningAdjustment:adjustment,priorityScore:Math.max(0,Math.min(100,candidate.priorityScore+adjustment))};})
  .sort((a,b)=>b.priorityScore-a.priorityScore||a.title.localeCompare(b.title));
}

export type VerificationScore={accepted:boolean;confidence:number;confidenceBasis:{sourceResolved:boolean;tenantMatched:boolean;fieldMatched:boolean;rulePresent:boolean;predicateMatched:boolean}};
const clamp=(value:number)=>Math.max(0,Math.min(100,Math.round(value)));
export function scoreVerifiedCandidate(candidate:Candidate,verification:VerificationScore,now=new Date()):Candidate{
 if(!verification.accepted)return candidate;
 const baseImpact={urgent:92,high:78,medium:61,low:43}[candidate.priority];
 const value=Number(candidate.businessValue??0);
 const valueBonus=Number.isFinite(value)&&value>0?Math.min(8,Math.log10(value+1)*2):0;
 const impact=clamp(baseImpact+valueBonus);
 const observed=Date.parse(candidate.observedAt);
 const ageDays=Number.isFinite(observed)?Math.max(0,(now.getTime()-observed)/86400000):0;
 const urgency=clamp(35+Math.min(65,ageDays*4));
 const confidence=clamp(verification.confidence*100);
 const basis=verification.confidenceBasis;
 const evidenceStrength=clamp((basis.sourceResolved?20:0)+(basis.tenantMatched?15:0)+(basis.fieldMatched?25:0)+(basis.rulePresent?15:0)+(basis.predicateMatched?25:0));
 const expectedOutcome=clamp(value>0?55+Math.log10(value+1)*12:55+impact*.35);
 const learningAdjustment=candidate.learningAdjustment??0;
 const total=clamp(impact*.30+urgency*.25+confidence*.20+evidenceStrength*.15+expectedOutcome*.10+learningAdjustment);
 const priority=total>=82?"urgent":total>=68?"high":total>=50?"medium":"low";
 const priorityBreakdown:PriorityBreakdown={impact,urgency,confidence,evidenceStrength,expectedOutcome,learningAdjustment,total};
 return{...candidate,priority,priorityScore:total,priorityBreakdown};
}
