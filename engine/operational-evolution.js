/**
 * Evidence-gated evolutionary policy search.
 * Bounded policy learning from verified outcomes; no source-code mutation,
 * live-policy writes, or authority grants occur here.
 */
const finite = (v, n) => {
  const x = Number(v);
  if (!Number.isFinite(x)) throw new Error(n + " must be finite.");
  return x;
};
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const round = x => Number(x.toFixed(6));

function policyOf(v, name = "policy") {
  if (!v || typeof v !== "object") throw new Error(name + " is required.");
  const p = {
    version: String(v.version || "1"),
    priority_threshold: finite(v.priority_threshold, name + ".priority_threshold"),
    confidence_floor: finite(v.confidence_floor ?? 0, name + ".confidence_floor"),
    max_actions: Math.floor(finite(v.max_actions ?? 3, name + ".max_actions"))
  };
  if (p.priority_threshold < 0 || p.priority_threshold > 1 ||
      p.confidence_floor < 0 || p.confidence_floor > 1 ||
      p.max_actions < 0 || p.max_actions > 20) throw new Error("Policy values are outside permitted bounds.");
  return p;
}

function episodesOf(rows, name) {
  if (!Array.isArray(rows)) throw new Error(name + " must be an array.");
  return rows.filter(r => r && r.verified === true && r.attribution === "direct" &&
    typeof r.success === "boolean" && typeof r.evidence_ref === "string" && r.evidence_ref.trim() &&
    Number.isFinite(Number(r.priority_score)) && Number(r.priority_score) >= 0 && Number(r.priority_score) <= 1 &&
    Number.isFinite(Number(r.confidence)) && Number(r.confidence) >= 0 && Number(r.confidence) <= 1
  ).map(r => ({ success:r.success, evidence_ref:r.evidence_ref.trim(),
    priority_score:Number(r.priority_score), confidence:Number(r.confidence) }));
}

function evaluate(p, rows) {
  let tp=0, tn=0, fp=0, fn=0;
  for (const r of rows) {
    const selected = r.priority_score >= p.priority_threshold && r.confidence >= p.confidence_floor;
    if (selected && r.success) tp++;
    else if (selected) fp++;
    else if (!r.success) tn++;
    else fn++;
  }
  const sensitivity = tp+fn ? tp/(tp+fn) : null;
  const specificity = tn+fp ? tn/(tn+fp) : null;
  return { samples:rows.length, true_positive:tp, true_negative:tn, false_positive:fp,
    false_negative:fn, sensitivity, specificity,
    false_positive_rate:specificity === null ? null : 1-specificity,
    balanced_accuracy:sensitivity === null || specificity === null ? null : (sensitivity+specificity)/2 };
}

function makeTrials(parents, step) {
  const seen = new Set(), out = [];
  for (const parent of parents) for (const dp of [-step,0,step]) for (const dc of [-step,0,step]) {
    const p = { version:parent.version+"+trial",
      priority_threshold:round(clamp(parent.priority_threshold+dp,0,1)),
      confidence_floor:round(clamp(parent.confidence_floor+dc,0,1)),
      max_actions:parent.max_actions };
    const key = [p.priority_threshold,p.confidence_floor,p.max_actions].join(":");
    if (!seen.has(key)) { seen.add(key); out.push(p); }
  }
  return out;
}

/**
 * Evolve a bounded operational policy using verified, directly attributable
 * episodes. Holdout evidence references must not overlap training references.
 * The evaluator remains fixed within the run. Candidate promotion is external.
 */
export function evolveOperationalPolicy(input = {}) {
  const live = policyOf(input.current_policy, "current_policy");
  const training = episodesOf(input.training_history, "training_history");
  const holdout = episodesOf(input.holdout_history, "holdout_history");
  const evaluator = typeof input.evaluator_version === "string" ? input.evaluator_version.trim() : "";
  if (!evaluator) throw new Error("evaluator_version is required.");
  const min = Math.max(8, Math.floor(finite(input.min_samples ?? 30, "min_samples")));
  const step = clamp(finite(input.mutation_step ?? 0.05, "mutation_step"), 0.01, 0.2);
  const gainRequired = clamp(finite(input.required_holdout_gain ?? 0.02, "required_holdout_gain"), 0, 1);
  const fprLimit = clamp(finite(input.max_false_positive_rate ?? 0.2, "max_false_positive_rate"), 0, 1);
  const parents = [live, ...(Array.isArray(input.archive) ? input.archive.slice(0,20).map(x=>policyOf(x,"archive policy")) : [])];
  const base = {
    status:"insufficient_evidence", live_policy_changed:false, evaluator_version:evaluator,
    current_policy:live, candidate_policy:null, training_metrics:evaluate(live,training),
    holdout_metrics:evaluate(live,holdout), training_samples:training.length, holdout_samples:holdout.length,
    candidates_evaluated:0, archive:[],
    limitations:[
      "Only directly attributable, independently verified outcomes are eligible.",
      "Reference disjointness is checked; upstream holdout independence cannot be proven here.",
      "The evaluator is fixed within this run and may be incomplete or misspecified.",
      "This searches policy thresholds, not neural weights, source code or the full architecture.",
      "A passing holdout is not a guarantee under distribution shift.",
      "The live policy is never changed; promotion requires separate authorised review."
    ]
  };
  if (training.length < min || holdout.length < min) return Object.freeze(base);
  const refs = new Set(training.map(x=>x.evidence_ref));
  if (holdout.some(x=>refs.has(x.evidence_ref))) return Object.freeze({...base,status:"rejected_holdout_contamination"});
  if (![training,holdout].every(rows=>rows.some(x=>x.success)&&rows.some(x=>!x.success)))
    return Object.freeze({...base,status:"class_coverage_insufficient"});

  const trials = makeTrials(parents,step);
  const scored = trials.map(policy=>({policy,training:evaluate(policy,training),holdout:evaluate(policy,holdout)}))
    .filter(x=>x.training.balanced_accuracy!==null && x.holdout.balanced_accuracy!==null &&
      x.holdout.false_positive_rate<=fprLimit)
    .sort((a,b)=>b.holdout.balanced_accuracy-a.holdout.balanced_accuracy ||
      a.holdout.false_positive_rate-b.holdout.false_positive_rate ||
      a.policy.priority_threshold-b.policy.priority_threshold);
  const baseline = base.holdout_metrics.balanced_accuracy;
  const best = scored[0] || null;
  const gain = best ? best.holdout.balanced_accuracy-baseline : null;
  const passed = !!best && gain>=gainRequired &&
    best.training.balanced_accuracy>=base.training_metrics.balanced_accuracy;
  const archive = scored.slice(0,10).map((x,i)=>({
    id:"policy-candidate-"+(i+1), policy:x.policy,
    training_balanced_accuracy:x.training.balanced_accuracy,
    holdout_balanced_accuracy:x.holdout.balanced_accuracy,
    holdout_false_positive_rate:x.holdout.false_positive_rate,
    evaluator_version:evaluator
  }));
  return Object.freeze({...base,
    status:passed?"candidate_passed_holdout":best?"candidate_rejected":"no_candidate_met_constraints",
    candidates_evaluated:trials.length, candidate_policy:passed?best.policy:null,
    candidate_training_metrics:best?.training??null, candidate_holdout_metrics:best?.holdout??null,
    baseline_holdout_balanced_accuracy:baseline,
    candidate_holdout_balanced_accuracy:best?.holdout.balanced_accuracy??null,
    holdout_gain:gain, archive,
    promotion:passed?"requires_separate_authorised_review":"not_eligible"
  });
}
