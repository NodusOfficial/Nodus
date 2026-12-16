const clamp = (value,min,max) => Math.min(max,Math.max(min,value));

function evaluatedPredictions(observations=[]) {
  const scored=observations.filter(row=>typeof row?.prediction_correct==="boolean");
  const byRecommendation=new Map();
  const anonymous=[];
  for(const row of scored){
    if(!row.recommendation_id){anonymous.push(row);continue;}
    const previous=byRecommendation.get(String(row.recommendation_id));
    const timestamp=row.outcome_observed_at||row.created_at||"";
    const previousTimestamp=previous?.outcome_observed_at||previous?.created_at||"";
    if(!previous||timestamp>=previousTimestamp)byRecommendation.set(String(row.recommendation_id),row);
  }
  return [...byRecommendation.values(),...anonymous];
}

export function predictionAccuracy(observations=[]) {
  const evaluated=evaluatedPredictions(observations);
  const correct=evaluated.filter(x=>x.prediction_correct).length;
  return {correct_predictions:correct,total_predictions:evaluated.length,accuracy:evaluated.length?correct/evaluated.length:null};
}

export function accuracyBy(observations=[],dimension="type") {
  const keyFor = row => dimension==="type"?row.source_finding_type
    : dimension==="worker"?row.worker_type
    : dimension==="customer"?row.customer_id
    : dimension==="industry"?row.industry:undefined;
  const groups=new Map();
  for(const row of evaluatedPredictions(observations)){
    const key=keyFor(row);
    if(key===undefined||key===null)continue;
    const group=groups.get(String(key))||[];group.push(row);groups.set(String(key),group);
  }
  return Object.fromEntries([...groups].sort(([a],[b])=>a.localeCompare(b)).map(([key,rows])=>[key,predictionAccuracy(rows)]));
}

export function calibrateConfidence(observations=[],{minimumSample=5,maxAdjustment=0.1}={}) {
  const evaluated=evaluatedPredictions(observations);
  const result=predictionAccuracy(evaluated);
  const scored=evaluated.filter(x=>x?.confidence!==null&&x?.confidence!==undefined&&Number.isFinite(Number(x.confidence)));
  const meanConfidence=scored.length?scored.reduce((sum,x)=>sum+clamp(Number(x.confidence),0,1),0)/scored.length:null;
  const eligible=scored.length>=minimumSample&&result.accuracy!==null;
  const adjustment=eligible?clamp(result.accuracy-meanConfidence,-Math.abs(maxAdjustment),Math.abs(maxAdjustment)):0;
  return {...result,mean_predicted_confidence:meanConfidence,confidence_adjustment:adjustment,calibrated:eligible};
}

export function scoreAsset({usageScore=0,outcomeScore=null,userFeedbackScore=null}={}) {
  const usage=clamp(Number(usageScore)||0,0,100);
  if(outcomeScore===null||outcomeScore===undefined||userFeedbackScore===null||userFeedbackScore===undefined||!Number.isFinite(Number(outcomeScore))||!Number.isFinite(Number(userFeedbackScore)))
    return {score:null,status:"insufficient_feedback"};
  const score=Math.round((0.4*usage+0.4*clamp(Number(outcomeScore),0,100)+0.2*clamp(Number(userFeedbackScore),0,100))*100)/100;
  return {score,status:score<40?"redesign":score>=75?"replicate_pattern":"monitor"};
}
