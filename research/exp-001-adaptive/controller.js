/**
 * EXP-001: Contextual adaptive strategy selection.
 *
 * This is a small, inspectable online learner. It is not a language model.
 * It learns which bounded search strategy performs best for observable
 * problem contexts using verified outcomes only.
 */

const STRATEGIES = Object.freeze(["breadth_first", "depth_first", "heuristic_best_first"]);

function finite(value, fallback = 0) {
  return Number.isFinite(value) ? value : fallback;
}

export function contextKey(context = {}) {
  const width = context.branchingBand ?? "unknown";
  const depth = context.depthBand ?? "unknown";
  const heuristic = context.heuristicBand ?? "unknown";
  return [width, depth, heuristic].map(value => String(value).slice(0, 32)).join("|");
}

export class AdaptiveStrategySelector {
  #arms = new Map();
  #epsilon;
  #random;

  constructor({ epsilon = 0.15, random = Math.random, snapshot } = {}) {
    if (!(epsilon >= 0 && epsilon <= 1)) {
      throw new Error("epsilon must be between 0 and 1");
    }
    if (typeof random !== "function") {
      throw new Error("random must be a function");
    }
    this.#epsilon = epsilon;
    this.#random = random;
    if (snapshot) this.restore(snapshot);
  }

  #arm(context, strategy) {
    const key = contextKey(context);
    if (!this.#arms.has(key)) this.#arms.set(key, new Map());
    const arms = this.#arms.get(key);
    if (!arms.has(strategy)) arms.set(strategy, { alpha: 1, beta: 1, observations: 0, rewardTotal: 0 });
    return arms.get(strategy);
  }

  select(context = {}) {
    const explore = this.#random() < this.#epsilon;
    if (explore) {
      return STRATEGIES[Math.floor(this.#random() * STRATEGIES.length) % STRATEGIES.length];
    }

    let best = [];
    let bestMean = -Infinity;
    for (const strategy of STRATEGIES) {
      const arm = this.#arm(context, strategy);
      const mean = arm.alpha / (arm.alpha + arm.beta);
      if (mean > bestMean + 1e-12) {
        bestMean = mean;
        best = [strategy];
      } else if (Math.abs(mean - bestMean) <= 1e-12) {
        best.push(strategy);
      }
    }
    return best[Math.floor(this.#random() * best.length) % best.length];
  }

  observe({ context = {}, strategy, reward, verified } = {}) {
    if (!STRATEGIES.includes(strategy)) throw new Error("Unknown strategy: " + strategy);
    if (verified !== true) throw new Error("Unverified outcomes cannot update the adaptive policy");
    const value = finite(reward, NaN);
    if (!(value >= 0 && value <= 1)) throw new Error("reward must be between 0 and 1");

    const arm = this.#arm(context, strategy);
    arm.alpha += value;
    arm.beta += 1 - value;
    arm.observations += 1;
    arm.rewardTotal += value;
    return { ...arm };
  }

  snapshot() {
    return {
      version: 1,
      epsilon: this.#epsilon,
      contexts: Object.fromEntries(
        [...this.#arms.entries()].map(([key, arms]) => [
          key,
          Object.fromEntries([...arms.entries()].map(([strategy, state]) => [strategy, { ...state }]))
        ])
      )
    };
  }

  restore(snapshot) {
    if (!snapshot || snapshot.version !== 1 || !snapshot.contexts || typeof snapshot.contexts !== "object") {
      throw new Error("Unsupported adaptive policy snapshot");
    }
    this.#arms.clear();
    for (const [key, strategies] of Object.entries(snapshot.contexts)) {
      const arms = new Map();
      for (const [strategy, state] of Object.entries(strategies)) {
        if (!STRATEGIES.includes(strategy)) continue;
        const alpha = finite(state.alpha, NaN);
        const beta = finite(state.beta, NaN);
        if (!(alpha > 0 && beta > 0)) throw new Error("Invalid posterior state");
        arms.set(strategy, {
          alpha,
          beta,
          observations: Math.max(0, Math.trunc(finite(state.observations))),
          rewardTotal: Math.max(0, finite(state.rewardTotal))
        });
      }
      this.#arms.set(key, arms);
    }
  }
}

export const AVAILABLE_STRATEGIES = STRATEGIES;
