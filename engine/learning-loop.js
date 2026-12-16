const clamp = (value,min,max) => Math.min(max,Math.max(min,value));

export function predictionAccuracy(observations=[]) {
  const evaluated=observations.filter(x=>typeof x?.prediction_correct==="boolean");
  const correct=evaluated.filter(x=>x.prediction_correct).length;
  return {correct_predictions:correct,total_predictions:evaluated.length,accuracy:evaluated.length?correct/evaluated.length:null};
}

export function accuracyBy(observations=[],dimension="type") {
  const keyFor = row => dimension==="type"?row.source_finding_type
    : dimension==="worker"?row.worker_type
    : dimension==="customer"?row.customer_id
    : dimension==="industry"?row.industry:undefined;
  const groups=new Map();
  for(const row of observations){
    const key=keyFor(row);
    if(key===undefined||key===null||typeof row.prediction_correct!=="boolean")continue;
    const group=groups.get(String(key))||[];group.push(row);groups.set(String(key),group);
  }
  return Object.fromEntries([...groups].sort(([a],[b])=>a.localeCompare(b)).map(([key,rows])=>[key,predictionAccuracy(rows)]));
}

export function calibrateConfidence(observations=[],{minimumSample=5,maxAdjustment=0.1}={}) {
  const result=predictionAccuracy(observations);
  const scored=observations.filter(x=>typeof x?.prediction_correct==="boolean"&&Number.isFinite(Number(x.confidence)));
  const meanConfidence=scored.length?scored.reduce((sum,x)=>sum+clamp(Number(x.confidence),0,1),0)/scored.length:null;
  const eligible=scored.length>=minimumSample&&result.accuracy!==null;
  const adjustment=eligible?clamp(result.accuracy-meanConfidence,-maxAdjustment,maxAdjustment):0;
  return {...result,mean_predicted_confidence:meanConfidence,confidence_adjustment:adjustment,calibrated:eligible};
}

export function scoreAsset({usageScore=0,outcomeScore=null,userFeedbackScore=null}={}) {
  const usage=clamp(Number(usageScore)||0,0,100);
  if(outcomeScore===null||outcomeScore===undefined||userFeedbackScore===null||userFeedbackScore===undefined||!Number.isFinite(Number(outcomeScore))||!Number.isFinite(Number(userFeedbackScore)))
    return {score:null,status:"insufficient_feedback"};
  const score=Math.round((0.4*usage+0.4*clamp(Number(outcomeScore),0,100)+0.2*clamp(Number(userFeedbackScore),0,100))*100)/100;
  return {score,status:score<40?"redesign":score>=75?"replicate_pattern":"monitor"};
}
