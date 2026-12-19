/**
 * EXP-001 synthetic combinatorial search environment.
 *
 * Each task is a planted goal path in an implicit branching tree.
 * Search agents receive only the root, branching factor, depth limit and a
 * noisy heuristic. The verifier retains the planted goal path.
 */

function mulberry32(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6D2B79F5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashPath(path, seed) {
  let hash = seed >>> 0;
  for (const part of path) hash = Math.imul(hash ^ (part + 1), 16777619) >>> 0;
  return hash >>> 0;
}

function samePath(a, b) {
  return a.length === b.length && a.every((part, index) => part === b[index]);
}

export function createSearchTask(seed, overrides = {}) {
  const random = mulberry32(seed);
  const branching = overrides.branching ?? (2 + Math.floor(random() * 3));
  const depth = overrides.depth ?? (4 + Math.floor(random() * 5));
  const heuristicNoise = overrides.heuristicNoise ?? Math.floor(random() * 7);

  if (!Number.isInteger(branching) || branching < 2 || branching > 5) {
    throw new Error("branching must be an integer from 2 to 5");
  }
  if (!Number.isInteger(depth) || depth < 3 || depth > 9) {
    throw new Error("depth must be an integer from 3 to 9");
  }
  if (!Number.isInteger(heuristicNoise) || heuristicNoise < 0 || heuristicNoise > 10) {
    throw new Error("heuristicNoise must be an integer from 0 to 10");
  }

  const goalPath = Array.from({ length: depth }, () => Math.floor(random() * branching));
  const heuristicBand = heuristicNoise <= 2 ? "reliable" : heuristicNoise <= 5 ? "noisy" : "unreliable";
  const context = {
    branchingBand: branching <= 2 ? "narrow" : branching <= 3 ? "medium" : "wide",
    depthBand: depth <= 5 ? "shallow" : "deep",
    heuristicBand
  };

  return Object.freeze({
    seed,
    branching,
    depth,
    heuristicNoise,
    context: Object.freeze(context),
    goalPath: Object.freeze(goalPath)
  });
}

function heuristic(path, task) {
  let mismatch = 0;
  for (let index = 0; index < path.length; index += 1) {
    if (path[index] !== task.goalPath[index]) mismatch += 1;
  }
  const remaining = task.depth - path.length;
  const noiseSeed = hashPath(path, task.seed ^ 0x9e3779b9);
  const noise = (noiseSeed % (task.heuristicNoise * 2 + 1)) - task.heuristicNoise;
  return remaining + mismatch * 2 + noise;
}

export function runSearch(task, strategy, budget = 160) {
  if (!["breadth_first", "depth_first", "heuristic_best_first"].includes(strategy)) {
    throw new Error("Unknown search strategy: " + strategy);
  }
  if (!Number.isInteger(budget) || budget < 1) throw new Error("budget must be a positive integer");

  const frontier = [{ path: [], priority: heuristic([], task) }];
  let expanded = 0;

  while (frontier.length && expanded < budget) {
    if (strategy === "depth_first") {
      frontier.sort((a, b) => b.path.length - a.path.length);
    } else if (strategy === "breadth_first") {
      frontier.sort((a, b) => a.path.length - b.path.length);
    } else {
      frontier.sort((a, b) => a.priority - b.priority || a.path.length - b.path.length);
    }

    const current = frontier.shift();
    if (samePath(current.path, task.goalPath)) {
      return { found: true, path: current.path, expanded, strategy };
    }
    if (current.path.length >= task.depth) continue;

    expanded += 1;
    const children = Array.from({ length: task.branching }, (_, branch) => {
      const path = [...current.path, branch];
      return { path, priority: heuristic(path, task) };
    });

    // Deterministic child ordering makes runs reproducible.
    if (strategy === "depth_first") children.reverse();
    frontier.push(...children);
  }

  return { found: false, path: null, expanded, strategy };
}

export function verifySearchResult(task, result, budget) {
  if (!result || !Number.isInteger(result.expanded) || result.expanded > budget) return false;
  if (result.found !== true || !Array.isArray(result.path)) return result.found === false;
  return result.path.length === task.depth
    && result.path.every((branch, index) => Number.isInteger(branch) && branch >= 0 && branch < task.branching)
    && samePath(result.path, task.goalPath);
}

export function scoreSearchResult(result, budget) {
  if (!result.found) return 0;
  return Math.max(0.5, 1 - result.expanded / (budget * 2));
}

export function seededRandom(seed) {
  return mulberry32(seed);
}
