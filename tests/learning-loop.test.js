import test from "node:test";
import assert from "node:assert/strict";
import {predictionAccuracy,accuracyBy,calibrateConfidence,scoreAsset} from "../engine/learning-loop.js";

test("prediction accuracy excludes unobserved predictions",()=>{
 const result=predictionAccuracy([{prediction_correct:true},{prediction_correct:false},{prediction_correct:null}]);
 assert.deepEqual(result,{correct_predictions:1,total_predictions:2,accuracy:0.5});
});
test("one recommendation contributes only its latest scored prediction",()=>{
 const rows=[
  {recommendation_id:"r1",prediction_correct:true,confidence:0.9,created_at:"2026-01-01"},
  {recommendation_id:"r1",prediction_correct:false,confidence:0.7,created_at:"2026-02-01"},
  {recommendation_id:"r2",prediction_correct:true,confidence:0.8,created_at:"2026-02-01"}
 ];
 assert.deepEqual(predictionAccuracy(rows),{correct_predictions:1,total_predictions:2,accuracy:0.5});
});
test("accuracy is segmented by type, worker, customer and industry",()=>{
 const rows=[
  {recommendation_id:"r1",prediction_correct:true,source_finding_type:"risk",worker_type:"risk",customer_id:"c1",industry:"saas"},
  {recommendation_id:"r2",prediction_correct:false,source_finding_type:"risk",worker_type:"risk",customer_id:"c2",industry:"saas"},
  {recommendation_id:"r3",prediction_correct:true,source_finding_type:"opportunity",worker_type:"revenue",customer_id:"c1",industry:"agency"}
 ];
 assert.equal(accuracyBy(rows,"type").risk.accuracy,0.5);
 assert.equal(accuracyBy(rows,"worker").revenue.accuracy,1);
 assert.equal(accuracyBy(rows,"customer").c1.accuracy,1);
 assert.equal(accuracyBy(rows,"industry").saas.accuracy,0.5);
});
test("confidence calibration requires a minimum sample, ignores null confidence and caps the adjustment",()=>{
 const tooFew=calibrateConfidence([{prediction_correct:true,confidence:0.4}],{minimumSample:2});
 assert.equal(tooFew.calibrated,false);assert.equal(tooFew.confidence_adjustment,0);
 const nullConfidence=calibrateConfidence([{prediction_correct:true,confidence:null}],{minimumSample:1});
 assert.equal(nullConfidence.calibrated,false);assert.equal(nullConfidence.mean_predicted_confidence,null);
 const enough=calibrateConfidence(Array.from({length:10},()=>({prediction_correct:true,confidence:0.5})),{minimumSample:5});
 assert.equal(enough.calibrated,true);assert.equal(enough.confidence_adjustment,0.1);
});
test("asset score follows the specified 40/40/20 weighting",()=>{
 assert.deepEqual(scoreAsset({usageScore:50,outcomeScore:100,userFeedbackScore:0}),{score:60,status:"monitor"});
 assert.equal(scoreAsset({usageScore:0}).status,"insufficient_feedback");
 assert.equal(scoreAsset({usageScore:0,outcomeScore:0,userFeedbackScore:0}).status,"redesign");
});
