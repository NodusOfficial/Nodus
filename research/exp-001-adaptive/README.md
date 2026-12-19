# EXP-001 — Adaptive strategy selection

## Question

Can a small online controller learn to select among bounded search strategies from observable problem context and verified outcomes, then retain that benefit on held-out instances?

## System under test

The experiment compares three search strategies in a synthetic planted-path tree:

- Breadth-first search
- Depth-first search
- Heuristic best-first search

The adaptive controller uses a contextual Beta-Bernoulli posterior for each strategy. It explores with epsilon-greedy selection and updates only from independently verified outcomes.

## Baselines

1. **Training-selected fixed strategy:** choose the strategy with the highest mean training reward, then freeze it for the held-out set.
2. **Random strategy:** select a strategy uniformly at random.
3. **Adaptive policy:** learn from training episodes, then freeze the learned policy during held-out evaluation.

Every strategy receives the same per-instance node-expansion budget.

## Run

Requires Node.js 20 or later.

```bash
node research/exp-001-adaptive/benchmark.js
```

Optional environment variables:

```bash
TRAIN_EPISODES=1200 TEST_EPISODES=600 SEARCH_BUDGET=160 SEED=20261219 node research/exp-001-adaptive/benchmark.js
```

Run tests with:

```bash
node --test tests/exp-001-adaptive.test.js
```

## Metrics

- Held-out success rate
- Mean node expansions
- Mean verified reward
- Per-context strategy posterior state

## Interpretation

A positive result requires improvement over the training-selected fixed strategy on held-out instances, not merely improvement over random selection. Repeat the experiment across multiple seeds and report confidence intervals before claiming a reliable advantage.

The experiment is deliberately narrow. It does not establish general intelligence, autonomous learning in arbitrary environments, or superiority over contemporary AI systems. It tests one falsifiable claim about adaptive strategy selection.
