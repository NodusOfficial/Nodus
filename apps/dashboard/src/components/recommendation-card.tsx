import {RecommendationFeedback} from "@/components/recommendation-feedback";
export function RecommendationCard({recommendation:r,probability,compact=false}:{recommendation:any;probability?:any;compact?:boolean}){
 const verification=r.verification_result??{};const evidence=r.recommendation_evidence??[];
 return <article className={compact?"briefing-recommendation compact":"briefing-recommendation"}>
  <div className="recommendation-card-meta"><span>{String(r.priority??"normal").toUpperCase()} · {r.priority_score??0}/100</span><span>{Math.round(Number(r.confidence??0)*100)}% EVIDENCE CONFIDENCE</span></div>
  <h3>{r.title}</h3><p>{r.rationale}</p>
  <div className="recommendation-next-action"><span>NEXT ACTION</span><strong>{r.suggested_action}</strong></div>
  {probability&&<div className="recommendation-probability"><span>{String(probability.metric).replaceAll("_"," ").toUpperCase()}</span><strong>{Math.round(Number(probability.updated_probability)*100)}%</strong><small>Prior {Math.round(Number(probability.prior_probability)*100)}% → Updated {Math.round(Number(probability.updated_probability)*100)}%</small></div>}
  <div className="recommendation-card-foot"><span className={verification.status==="verified"?"verified-state":"pending-state"}>{verification.status==="verified"?"SOURCE VERIFIED":"VERIFICATION STATUS"}</span><span>{evidence.length} evidence records</span></div>
  <RecommendationFeedback id={r.id}/>
  <details><summary>Inspect evidence and reasoning</summary>
   {evidence.map((e:any)=><p className="muted" key={e.id??e.source_id}>{e.source_table}.{e.source_field}: {JSON.stringify(e.observed_value)} — {e.explanation}</p>)}
   <p className="muted">Verification: {verification.reason??"No verification explanation recorded."}</p>
   <p className="muted"><strong>Alternative explanation:</strong> {verification.alternative_explanation??"No alternative explanation recorded."}</p>
   <p className="muted">Priority — impact {r.priority_breakdown?.impact??"—"}, urgency {r.priority_breakdown?.urgency??"—"}, evidence confidence {r.priority_breakdown?.confidence??"—"}, evidence strength {r.priority_breakdown?.evidenceStrength??"—"}, expected outcome {r.priority_breakdown?.expectedOutcome??"—"}, learning adjustment {r.priority_breakdown?.learningAdjustment??0}.</p>
  </details>
 </article>;
}
