import type {Candidate} from "@nodus/recommendation-engine";
export type EvidenceRow={id:string;organization_id:string;[key:string]:unknown};
export type EvidenceLoader=(table:string,id:string,organizationId:string)=>Promise<EvidenceRow|null>;
export type Verification={accepted:boolean;confidence:number;confidenceBasis:{sourceResolved:boolean;tenantMatched:boolean;fieldMatched:boolean;rulePresent:boolean};reason:string;source:EvidenceRow|null};
const allowed=new Set(["clients","projects","tasks","opportunities"]);
export async function verifyCandidate(candidate:Candidate,organizationId:string,load:EvidenceLoader):Promise<Verification>{
 if(!allowed.has(candidate.sourceTable))return{accepted:false,confidence:0,confidenceBasis:{sourceResolved:false,tenantMatched:false,fieldMatched:false,rulePresent:false},reason:"Source table is not permitted.",source:null};
 const source=await load(candidate.sourceTable,candidate.sourceId,organizationId);
 if(!source)return{accepted:false,confidence:0,confidenceBasis:{sourceResolved:false,tenantMatched:false,fieldMatched:false,rulePresent:true},reason:"Evidence source no longer exists or is inaccessible.",source:null};
 const tenantMatched=source.organization_id===organizationId;
 const fieldMatched=Object.prototype.hasOwnProperty.call(source,candidate.sourceField)&&JSON.stringify(source[candidate.sourceField])===JSON.stringify(candidate.observedValue);
 const rulePresent=Boolean(candidate.ruleId&&candidate.rationale&&candidate.suggestedAction);
 const accepted=tenantMatched&&fieldMatched&&rulePresent;
 const confidence=accepted?Number((0.75+(fieldMatched?0.15:0)+(tenantMatched?0.1:0)).toFixed(2)):0;
 return{accepted,confidence,confidenceBasis:{sourceResolved:true,tenantMatched,fieldMatched,rulePresent},reason:accepted?"Source record, tenant boundary, observed field and rule contract verified.":"Evidence did not match the current source record or failed a required check.",source};
}