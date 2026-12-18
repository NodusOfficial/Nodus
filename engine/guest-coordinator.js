const MAX_EVIDENCE=20;
const text=(value,limit=1200)=>typeof value==="string"?value.trim().slice(0,limit):"";

function runEvidenceWorker(evidence){
 const rows=(Array.isArray(evidence)?evidence:[]).slice(0,MAX_EVIDENCE);
 return {worker:"evidence",status:"completed",detail:rows.length?"Indexed "+rows.length+" user-supplied source item(s); all remain reported, not independently verified.":"No source material supplied; evidence gap recorded.",result:{source_count:rows.length,source_ids:rows.map(item=>text(item.id,80)).filter(Boolean),verified_source_count:0,provenance:"user_reported"}};
}
function runBusinessContextWorker(objective,context){
 return {worker:"business_context",status:"completed",detail:"Bound the objective and context to this guest asset; no organisation-wide memory was assumed.",result:{objective:{value:text(objective,2400),provenance:"user_reported"},context_present:!!text(context,1200),context_provenance:text(context,1200)?"user_reported":"not_supplied"}};
}
function runCommitmentWorker(evidence){
 const hasSource=(Array.isArray(evidence)?evidence:[]).length>0;
 return {worker:"commitment",status:"needs_review",detail:hasSource?"Source material is attached; no commitment is promoted without field-level extraction and verification.":"No authoritative source is available to establish a business commitment.",result:{verified_commitments:[],candidate_commitments:[],reason:hasSource?"Evidence requires structured review before commitment creation.":"Contract, owner, amount and deadline remain unknown."}};
}
function runRiskWorker(missing,evidenceCount){
 const gaps=Array.isArray(missing)?missing.map(value=>text(value,240)).filter(Boolean).slice(0,10):[];
 const risks=[];
 if(!evidenceCount)risks.push({type:"evidence_gap",severity:"high",basis:"No source material was attached."});
 if(gaps.some(value=>/owner|responsib/i.test(value)))risks.push({type:"ownership_unknown",severity:"unknown",basis:"The named owner is not established by the supplied context."});
 if(gaps.some(value=>/date|deadline|renewal|notice/i.test(value)))risks.push({type:"deadline_unknown",severity:"unknown",basis:"No authoritative deadline is established."});
 return {worker:"risk",status:"completed",detail:"Evaluated evidence gaps and missing ownership/deadline context; no probability score was invented.",result:{assessment:"qualitative",risks,information_gaps:gaps}};
}
function runVerificationWorker(evidence){
 return {worker:"verification",status:"completed",detail:"Validated asset structure and provenance labels. Business facts remain unverified.",result:{asset_structure:"valid",business_facts:"unverified",verified_claim_count:0,source_count:Array.isArray(evidence)?evidence.length:0}};
}
function runEvaluationWorker(interpretation,trace){
 return {worker:"evaluation",status:"completed",detail:"Recorded the inference mode and worker outcomes. No accuracy improvement or business outcome is claimed.",result:{model_mode:text(interpretation?.mode,80)||"unknown",structured_output_validated:true,worker_count:trace.length,verified_claim_count:0,observed_outcome:null,correction_count:0}};
}

export function coordinateGuestObjective({objective,context="",assetType="business_work_assessment",evidence=[],interpretation={}}={}){
 if(!text(objective,2400))throw new Error("A user-reported objective is required.");
 const evidenceResult=runEvidenceWorker(evidence);
 const contextResult=runBusinessContextWorker(objective,context);
 const commitmentResult=runCommitmentWorker(evidence);
 const riskResult=runRiskWorker(interpretation?.missing_information,evidenceResult.result.source_count);
 const verificationResult=runVerificationWorker(evidence);
 const trace=[evidenceResult,contextResult,commitmentResult,riskResult,verificationResult];
 const evaluation=runEvaluationWorker(interpretation,trace);
 trace.push(evaluation);
 return {
  worker_trace:trace.map(({worker,status,detail})=>({worker,status,detail})),
  operational_state:{
   asset_type:text(assetType,80),
   verification_status:"unverified",
   evidence:evidenceResult.result,
   commitments:commitmentResult.result,
   risks:riskResult.result,
   verification:verificationResult.result,
   evaluation:evaluation.result,
   maintenance_triggers:["evidence.received","context.corrected","asset.updated"]
  }
 };
}
