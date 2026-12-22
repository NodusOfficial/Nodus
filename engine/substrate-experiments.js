const EXPERIMENT_VERSION = "substrate-exp-001";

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
