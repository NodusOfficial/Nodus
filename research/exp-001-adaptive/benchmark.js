import { AdaptiveStrategySelector, AVAILABLE_STRATEGIES } from "./controller.js";
import { createSearchTask, runSearch, scoreSearchResult, seededRandom, verifySearchResult } from "./search-environment.js";

function summarize(rows) {
  const successes = rows.filter(row => row.success).length;
  return {
    episodes: rows.length,
    successRate: rows.length ? successes / rows.length : 0,
    meanExpansions: rows.length ? rows.reduce((sum, row) => sum + row.expanded, 0) / rows.length : 0,
    meanReward: rows.length ? rows.reduce((sum, row) => sum + row.reward, 0) / rows.length : 0
  };
}

function runPolicy(tasks, choose, { budget, learn } = {}) {
  const rows = [];
  for (const task of tasks) {
    const strategy = choose(task);
    const result = runSearch(task, strategy, budget);
    const verified = verifySearchResult(task, result, budget);
    const reward = verified ? scoreSearchResult(result, budget) : 0;
    rows.push({ strategy, success: verified && result.found, expanded: result.expanded, reward });
    if (learn) learn({ context: task.context, strategy, reward, verified });
  }
  return rows;
}

function makeTasks(startSeed, count) {
  return Array.from({ length: count }, (_, index) => createSearchTask(startSeed + index));
}

export function runExp001({
  trainEpisodes = 600,
  testEpisodes = 300,
  budget = 160,
  seed = 20261219,
  epsilon = 0.2
} = {}) {
  if (![trainEpisodes, testEpisodes, budget].every(value => Number.isInteger(value) && value > 0)) {
    throw new Error("Episode counts and budget must be positive integers");
  }

  const training = makeTasks(seed, trainEpisodes);
  const testing = makeTasks(seed + 100000, testEpisodes);
  const random = seededRandom(seed ^ 0x51f15e);

  const selector = new AdaptiveStrategySelector({ epsilon, random });
  const adaptiveTraining = runPolicy(training, task => selector.select(task.context), {
    budget,
    learn: outcome => selector.observe(outcome)
  });

  const fixedTrainingScores = AVAILABLE_STRATEGIES.map(strategy => ({
    strategy,
    summary: summarize(runPolicy(training, () => strategy, { budget }))
  })).sort((a, b) => b.summary.meanReward - a.summary.meanReward);
  const selectedFixedStrategy = fixedTrainingScores[0].strategy;

  const adaptiveTest = runPolicy(testing, task => selector.select(task.context), { budget });
  const fixedTest = runPolicy(testing, () => selectedFixedStrategy, { budget });
  const randomTest = runPolicy(testing, () => AVAILABLE_STRATEGIES[Math.floor(random() * AVAILABLE_STRATEGIES.length)], { budget });

  return {
    experiment: "EXP-001",
    title: "Adaptive strategy selection for bounded combinatorial search",
    seed,
    config: { trainEpisodes, testEpisodes, budget, epsilon },
    training: {
      adaptive: summarize(adaptiveTraining),
      fixedStrategySelection: fixedTrainingScores
    },
    heldOut: {
      adaptive: summarize(adaptiveTest),
      trainingSelectedFixed: { strategy: selectedFixedStrategy, ...summarize(fixedTest) },
      random: summarize(randomTest)
    },
    policy: selector.snapshot(),
    limitations: [
      "Synthetic planted-path search environment; not a real business workload.",
      "The context features are supplied by the benchmark generator.",
      "Results support only this experiment and configuration.",
      "Run multiple seeds and report uncertainty before making comparative claims."
    ]
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const result = runExp001({
    trainEpisodes: Number(process.env.TRAIN_EPISODES || 600),
    testEpisodes: Number(process.env.TEST_EPISODES || 300),
    budget: Number(process.env.SEARCH_BUDGET || 160),
    seed: Number(process.env.SEED || 20261219)
  });
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
}
