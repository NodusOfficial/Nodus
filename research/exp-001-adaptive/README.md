# EXP-001 — Adaptive strategy selection

## Question
Can an online controller select among bounded search strategies using observable problem context and verified outcomes, then retain that benefit on held-out instances?

## System under test
Three strategies search a synthetic planted-path tree: breadth-first, depth-first and heuristic best-first. The controller uses contextual Beta-Bernoulli posteriors and epsilon-greedy exploration. It updates only from independently verified outcomes.

## Baselines
1. Training-selected fixed strategy: choose the best mean-reward strategy on training episodes, then freeze it.
2. Random strategy: uniform selection.
3. Adaptive policy: learn during training, then freeze during held-out evaluation.

Every strategy receives the same per-instance node-expansion budget.

## Run
Requires Node.js 20 or later.
```bash
node research/exp-001-adaptive/benchmark.js
node --test tests/exp-001-adaptive.test.js
```
Optional variables: `TRAIN_EPISODES`, `TEST_EPISODES`, `SEARCH_BUDGET`, `SEED`.

## Metrics
Held-out success rate, mean node expansions, mean verified reward and per-context posterior state.

## Interpretation
A positive result requires improvement over the training-selected fixed strategy on held-out instances, not merely over random selection. Repeat across multiple seeds and report confidence intervals before claiming a reliable advantage.

This narrow experiment does not establish general intelligence, autonomous learning in arbitrary environments, or superiority over contemporary AI systems.
