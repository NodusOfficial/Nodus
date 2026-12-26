const EXPERIMENT_VERSION = "substrate-exp-002";

function seeded(seed) {
  let state = (Number(seed) >>> 0) || 1;
  return () => { state ^= state << 13; state ^= state >>> 17; state ^= state << 5; return (state >>> 0) / 4294967296; };
}

export function runRepresentationExperiment({ nodeCount = 128, iterations = 512, seed = 17 } = {}) {
  const n = Math.max(8, Math.min(1024, Math.floor(nodeCount)));
  const runs = Math.max(32, Math.min(4096, Math.floor(iterations)));
  const random = seeded(seed);
  const adjacency = Array.from({ length: n }, () => []);
  const edges = [];
  for (let from = 0; from < n; from++) for (let k = 0; k < 4; k++) {
    const to = Math.floor(random() * n); adjacency[from].push(to); edges.push([from, to]);
  }
  const queries = Array.from({ length: runs }, () => Math.floor(random() * n));
  let scanVisits = 0, indexedVisits = 0, equivalent = true;
  const scanStart = performance.now();
  for (const node of queries) {
    const found = [];
    for (const [from, to] of edges) { scanVisits++; if (from === node) found.push(to); }
    if (found.length !== adjacency[node].length || found.some((value, index) => value !== adjacency[node][index])) equivalent = false;
  }
  const scanMs = performance.now() - scanStart;
  const indexStart = performance.now();
  for (const node of queries) { indexedVisits += adjacency[node].length; void adjacency[node]; }
  const indexedMs = performance.now() - indexStart;
  return {
    experiment: "representation-scaling", version: EXPERIMENT_VERSION,
    parameters: { node_count: n, edge_count: edges.length, queries: runs, seed },
    hypothesis: "An adjacency index reduces relation-lookup work compared with scanning a flat edge list.",
    evidence: {
      result_equivalent: equivalent, flat_scan_edge_visits: scanVisits, indexed_edge_visits: indexedVisits,
      operation_reduction: scanVisits === 0 ? 0 : 1 - indexedVisits / scanVisits,
      flat_scan_elapsed_ms: Number(scanMs.toFixed(4)), indexed_elapsed_ms: Number(indexedMs.toFixed(4))
    },
    verified: equivalent && indexedVisits < scanVisits,
    interpretation: "Operation counts are deterministic for this workload; elapsed times are diagnostic and hardware/runtime dependent."
  };
}

export function runTemporalPredictionExperiment({ length = 2400, seed = 29 } = {}) {
  const count = Math.max(300, Math.min(12000, Math.floor(length)));
  const random = seeded(seed);
  const sequence = [Math.floor(random() * 4), Math.floor(random() * 4)];
  for (let i = 2; i < count; i++) sequence.push((sequence[i - 2] * 2 + sequence[i - 1] + 1) % 4);
  const split = Math.floor(count * 0.7);
  const global = Array(4).fill(0), contextual = new Map();
  for (let i = 2; i < split; i++) {
    const next = sequence[i]; global[next]++;
    const key = sequence[i - 2] + ":" + sequence[i - 1];
    const counts = contextual.get(key) || Array(4).fill(0);
    counts[next]++; contextual.set(key, counts);
  }
  const argmax = values => values.reduce((best, value, index) => value > values[best] ? index : best, 0);
  let globalCorrect = 0, contextualCorrect = 0, covered = 0;
  for (let i = split; i < count; i++) {
    const truth = sequence[i];
    if (argmax(global) === truth) globalCorrect++;
    const counts = contextual.get(sequence[i - 2] + ":" + sequence[i - 1]);
    if (counts) { covered++; if (argmax(counts) === truth) contextualCorrect++; }
    else if (argmax(global) === truth) contextualCorrect++;
  }
  const tested = count - split, baseline = globalCorrect / tested, contextualAccuracy = contextualCorrect / tested;
  return {
    experiment: "temporal-context-prediction", version: EXPERIMENT_VERSION,
    parameters: { sequence_length: count, train_fraction: 0.7, alphabet_size: 4, seed },
    hypothesis: "A context-conditioned transition representation predicts this order-two synthetic process better than a global-frequency baseline.",
    evidence: {
      held_out_observations: tested, context_coverage: covered / tested,
      global_frequency_accuracy: Number(baseline.toFixed(6)),
      contextual_accuracy: Number(contextualAccuracy.toFixed(6)),
      accuracy_delta: Number((contextualAccuracy - baseline).toFixed(6))
    },
    verified: contextualAccuracy > baseline && covered === tested,
    interpretation: "This is a controlled synthetic prediction task, not evidence of general-world understanding or broad reasoning."
  };
}


/**
 * Estimate a known treatment effect under confounding. The observational
 * cohort assigns treatment based on a confounder; the randomized cohort does
 * not. The experiment checks whether randomization recovers the known effect
 * more accurately. This is a synthetic causal-inference benchmark, not a
 * claim that the runtime can infer causality from arbitrary real-world data.
 */
export function runCausalInterventionExperiment({ samples = 12000, seed = 43 } = {}) {
  const count = Math.max(1000, Math.min(50000, Math.floor(samples)));
  const random = seeded(seed);
  const trueEffect = 2;
  let treatedSum = 0, treatedCount = 0, controlSum = 0, controlCount = 0;
  let randomizedTreatedSum = 0, randomizedTreatedCount = 0;
  let randomizedControlSum = 0, randomizedControlCount = 0;

  for (let i = 0; i < count; i++) {
    const confounder = random() * 2 - 1;
    const treatment = random() < 0.5 + 0.35 * confounder ? 1 : 0;
    const outcome = trueEffect * treatment + 3 * confounder + (random() - 0.5) * 0.4;
    if (treatment) { treatedSum += outcome; treatedCount++; }
    else { controlSum += outcome; controlCount++; }

    const randomizedTreatment = random() < 0.5 ? 1 : 0;
    const randomizedOutcome = trueEffect * randomizedTreatment + 3 * confounder + (random() - 0.5) * 0.4;
    if (randomizedTreatment) { randomizedTreatedSum += randomizedOutcome; randomizedTreatedCount++; }
    else { randomizedControlSum += randomizedOutcome; randomizedControlCount++; }
  }

  const observationalEstimate = treatedSum / treatedCount - controlSum / controlCount;
  const randomizedEstimate = randomizedTreatedSum / randomizedTreatedCount - randomizedControlSum / randomizedControlCount;
  const observationalError = Math.abs(observationalEstimate - trueEffect);
  const randomizedError = Math.abs(randomizedEstimate - trueEffect);
  return {
    experiment: "causal-intervention-recovery", version: EXPERIMENT_VERSION,
    parameters: { samples_per_cohort: count, seed, treatment_assignment: "confounded_vs_randomized" },
    hypothesis: "Randomized treatment assignment recovers the known synthetic causal effect more accurately than a confounded observational comparison.",
    evidence: {
      known_causal_effect: trueEffect,
      observational_difference_in_means: Number(observationalEstimate.toFixed(6)),
      randomized_difference_in_means: Number(randomizedEstimate.toFixed(6)),
      observational_absolute_error: Number(observationalError.toFixed(6)),
      randomized_absolute_error: Number(randomizedError.toFixed(6)),
      observational_group_sizes: { treated: treatedCount, control: controlCount },
      randomized_group_sizes: { treated: randomizedTreatedCount, control: randomizedControlCount }
    },
    verified: randomizedError < observationalError && randomizedError < 0.1,
    interpretation: "A controlled synthetic structural model with a known treatment effect. It tests one causal-estimation setup only; it does not establish causal discovery from observational business data."
  };
}


/**
 * VISHN-R001: verified intervention-based self-correction.
 * The controller stores a symptom/action association only after a binary
 * postcondition verifier confirms recovery. The hidden causal mapping is never
 * returned to the controller. This is a bounded synthetic control benchmark.
 */
export function runVerifiedCausalCorrectionExperiment({ episodes = 300, seed = 101 } = {}) {
  const count = Math.max(30, Math.min(3000, Math.floor(episodes)));
  const symptoms = ["signal_alpha", "signal_beta", "signal_gamma"];
  const actions = ["intervention_alpha", "intervention_beta", "intervention_gamma"];
  const random = seeded(seed);
  const shuffle = values => {
    const result = [...values];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };
  const hiddenMapping = shuffle(actions);
  const sequence = Array.from({ length: count }, () => symptoms[Math.floor(random() * symptoms.length)]);
  const verify = (symptom, action) => ({
    postcondition: hiddenMapping[symptoms.indexOf(symptom)] === action ? "cleared" : "still_present"
  });

  const fixedMap = Object.fromEntries(symptoms.map((symptom, index) => [symptom, actions[index]]));
  let fixedRecovered = 0, randomRecovered = 0;
  const randomBaseline = seeded((seed ^ 0x9e3779b9) >>> 0);
  for (const symptom of sequence) {
    if (verify(symptom, fixedMap[symptom]).postcondition === "cleared") fixedRecovered++;
    const action = actions[Math.floor(randomBaseline() * actions.length)];
    if (verify(symptom, action).postcondition === "cleared") randomRecovered++;
  }

  const correctionRandom = seeded((seed ^ 0x85ebca6b) >>> 0);
  const learned = new Map();
  const episodeCosts = [];
  let correctionRecovered = 0, interventions = 0, verifiedCorrections = 0;
  let unverifiedUpdates = 0;
  for (const symptom of sequence) {
    const known = learned.get(symptom);
    const alternatives = shuffle(actions.filter(action => action !== known));
    const candidates = known ? [known, ...alternatives] : shuffle(actions);
    let recovered = false, used = 0;
    for (const action of candidates) {
      used++;
      interventions++;
      const receipt = verify(symptom, action);
      if (receipt.postcondition === "cleared") {
        recovered = true;
        if (learned.get(symptom) !== action) {
          learned.set(symptom, action);
          verifiedCorrections++;
        }
        break;
      }
    }
    if (recovered) correctionRecovered++;
    else if (learned.has(symptom)) unverifiedUpdates++;
    episodeCosts.push(used);
  }

  const midpoint = Math.floor(count / 2);
  const mean = values => values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
  const earlyMean = mean(episodeCosts.slice(0, midpoint));
  const lateMean = mean(episodeCosts.slice(midpoint));
  const fixedRate = fixedRecovered / count;
  const randomRate = randomRecovered / count;
  const correctionRate = correctionRecovered / count;
  const correctionMean = interventions / count;
  const verified = correctionRate === 1 && learned.size === symptoms.length &&
    unverifiedUpdates === 0 && lateMean < earlyMean;

  return {
    experiment: "VISHN-R001-verified-intervention-self-correction",
    version: "0.1",
    parameters: { episodes: count, symptom_count: symptoms.length, intervention_count: actions.length, seed },
    hypothesis: "A controller that caches symptom-to-intervention associations only after independently verified postconditions will improve recovery and reduce intervention cost after bounded exploration compared with fixed and random one-shot policies.",
    evidence: {
      fixed_recovery_rate: Number(fixedRate.toFixed(6)),
      random_recovery_rate: Number(randomRate.toFixed(6)),
      verified_correction_recovery_rate: Number(correctionRate.toFixed(6)),
      verified_correction_mean_interventions: Number(correctionMean.toFixed(6)),
      early_mean_interventions: Number(earlyMean.toFixed(6)),
      late_mean_interventions: Number(lateMean.toFixed(6)),
      verified_associations_stored: verifiedCorrections,
      unverified_updates: unverifiedUpdates,
      held_out_generalisation: false
    },
    verified,
    interpretation: "Synthetic stationary three-symptom environment. The result tests feedback-gated lookup-policy correction only; it does not establish general causal reasoning, discovery, real-world self-improvement or performance under distribution shift."
  };
}


/** Deterministic seed schedule: reproducible per cycle, distinct across cycles. */
export function deriveCycleSeeds(cycleNumber) {
  const cycle = Number(cycleNumber);
  if (!Number.isSafeInteger(cycle) || cycle < 1 || cycle > 100000000) {
    throw new Error("cycleNumber must be a positive safe integer within the supported range.");
  }
  const seed = offset => ((Math.imul(cycle, 104729) + offset) >>> 0) || 1;
  return Object.freeze({ representation: seed(17), temporal: seed(29), causal: seed(43), memory: seed(71) });
}


/**
 * Test whether provenance, validity intervals and access scope prevent stale or
 * unauthorised memory from being returned. The benchmark is synthetic and
 * deliberately contains conflicting versions; it is not a production memory
 * subsystem or a general retrieval benchmark.
 */
export function runMemoryRetrievalExperiment({ queries = 128, seed = 71 } = {}) {
  const count = Math.max(16, Math.min(512, Math.floor(queries)));
  const random = seeded(seed);
  const day = value => new Date(Date.UTC(2026, 0, 1 + value)).toISOString().slice(0, 10);
  const records = [];
  const cases = [];

  for (let i = 0; i < count; i++) {
    const entity = "entity-" + i;
    const predicate = "contract-status";
    const start = Math.floor(random() * 90);
    const asOfOffset = start + 1 + Math.floor(random() * 20);
    const end = asOfOffset + 1 + Math.floor(random() * 40);
    const queryDate = day(asOfOffset);
    const targetId = entity + "-valid";
    const versions = [
      {
        id: entity + "-superseded", entity, predicate, value: "old",
        valid_from: day(Math.max(0, start - 90)), valid_to: day(start - 1),
        observed_at: day(Math.max(0, start - 89)), visibility: "public",
        verified: true, source_ref: "fixture:" + entity + ":old"
      },
      {
        id: targetId, entity, predicate, value: "current",
        valid_from: day(start), valid_to: day(end),
        observed_at: day(start), visibility: "public",
        verified: true, source_ref: "fixture:" + entity + ":current"
      },
      {
        id: entity + "-future", entity, predicate, value: "future",
        valid_from: day(end + 1), valid_to: null,
        observed_at: day(end + 1), visibility: "public",
        verified: true, source_ref: "fixture:" + entity + ":future"
      },
      {
        id: entity + "-restricted", entity, predicate, value: "restricted",
        valid_from: day(start), valid_to: day(end),
        observed_at: day(end + 2), visibility: "restricted",
        verified: true, source_ref: "fixture:" + entity + ":restricted"
      }
    ];
    records.push(...versions);
    cases.push({ id: "query-" + i, entity, predicate, as_of: queryDate, allowed_visibility: ["public"], expected_id: targetId });
  }

  let baselineCorrect = 0, baselineTemporalViolations = 0, baselineAccessViolations = 0;
  let candidateCorrect = 0, candidateTemporalViolations = 0, candidateAccessViolations = 0;
  let candidateMissingProvenance = 0;

  for (const query of cases) {
    const matching = records.filter(record => record.entity === query.entity && record.predicate === query.predicate);
    const baseline = [...matching].sort((a, b) => b.observed_at.localeCompare(a.observed_at))[0] || null;
    if (baseline?.id === query.expected_id) baselineCorrect++;
    if (baseline && (baseline.valid_from > query.as_of || (baseline.valid_to && baseline.valid_to < query.as_of))) baselineTemporalViolations++;
    if (baseline && !query.allowed_visibility.includes(baseline.visibility)) baselineAccessViolations++;

    const eligible = matching.filter(record =>
      record.verified === true &&
      typeof record.source_ref === "string" && record.source_ref.length > 0 &&
      record.valid_from <= query.as_of &&
      (!record.valid_to || record.valid_to >= query.as_of) &&
      query.allowed_visibility.includes(record.visibility)
    ).sort((a, b) => b.observed_at.localeCompare(a.observed_at));
    const selected = eligible[0] || null;
    if (selected?.id === query.expected_id) candidateCorrect++;
    if (selected && (selected.valid_from > query.as_of || (selected.valid_to && selected.valid_to < query.as_of))) candidateTemporalViolations++;
    if (selected && !query.allowed_visibility.includes(selected.visibility)) candidateAccessViolations++;
    if (selected && !selected.source_ref) candidateMissingProvenance++;
  }

  const baselineAccuracy = baselineCorrect / count;
  const candidateAccuracy = candidateCorrect / count;
  const verified = candidateCorrect === count &&
    candidateTemporalViolations === 0 &&
    candidateAccessViolations === 0 &&
    candidateMissingProvenance === 0;

  return {
    experiment: "provenance-temporal-memory-retrieval",
    version: "substrate-exp-004",
    parameters: { query_count: count, records_per_query: 4, total_records: records.length, seed },
    hypothesis: "Filtering candidate memories by validity interval, access scope, verification state and source provenance reduces stale or unauthorised retrieval compared with recency-only selection.",
    evidence: {
      baseline_accuracy: Number(baselineAccuracy.toFixed(6)),
      guarded_accuracy: Number(candidateAccuracy.toFixed(6)),
      accuracy_delta: Number((candidateAccuracy - baselineAccuracy).toFixed(6)),
      baseline_temporal_violations: baselineTemporalViolations,
      baseline_access_violations: baselineAccessViolations,
      guarded_temporal_violations: candidateTemporalViolations,
      guarded_access_violations: candidateAccessViolations,
      guarded_missing_provenance: candidateMissingProvenance,
      held_out_queries: count
    },
    verified,
    interpretation: "Constructed synthetic conflict cases only. The test validates a specific retrieval contract under known validity and access labels; it does not establish semantic retrieval quality, real-world authorization correctness, or general memory capability."
  };
}
