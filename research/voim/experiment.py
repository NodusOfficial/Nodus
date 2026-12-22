"""Seeded EXP-001 comparison: fixed-priority vs adaptive policy.

The environment is synthetic. This script reports observations; it does not
assume the adaptive policy will outperform the baseline.
"""
from __future__ import annotations

import argparse
import json
import random
from typing import Dict, Type

from core import (
    AdaptivePolicy,
    BusinessState,
    Commitment,
    Dependency,
    Evidence,
    FixedPriorityPolicy,
    IntelligenceSystem,
)


def episode(seed: int, policy_kind: str, steps: int = 8) -> Dict[str, float]:
    rng = random.Random(seed)
    day = rng.randint(1, 5)
    due_day = day + rng.choice([0, 1, 2, 4])
    has_dependency = rng.random() < 0.65
    dependency_id = "dep-1"
    commitment = Commitment(
        "commit-1", "Synthetic customer", "owner-1",
        "Complete renewal readiness work", due_day,
        float(rng.choice([5000, 10000, 25000])),
        dependency_ids=(dependency_id,) if has_dependency else (),
    )
    dependencies = {
        dependency_id: Dependency(dependency_id, "commit-1", "Resolve prerequisite")
    } if has_dependency else {}
    evidence = [
        Evidence("ev-due", "commit-1", "due_day", str(due_day), "synthetic_contract", day)
    ]
    if has_dependency:
        evidence.append(Evidence("ev-dep", dependency_id, "status", "open", "synthetic_ticket", day))
    state = BusinessState(day, {"commit-1": commitment}, dependencies, evidence)

    policy = AdaptivePolicy(exploration=0.08) if policy_kind == "adaptive" else FixedPriorityPolicy()
    system = IntelligenceSystem(policy)
    verified = 0
    attempted = 0
    for _ in range(steps):
        state, operation, result = system.step(state)
        if operation is None:
            break
        attempted += 1
        verified += int(bool(result and result.passed))

    unresolved = sum(item.status != "resolved" for item in state.dependencies.values())
    contact_review_missing = int(
        due_day - state.day <= 2 and not state.commitments["commit-1"].contacted
    )
    return {
        "verified_operations": float(verified),
        "attempted_operations": float(attempted),
        "unresolved_dependencies": float(unresolved),
        "missing_contact_reviews": float(contact_review_missing),
    }


def run(episodes: int, seed: int) -> Dict[str, object]:
    if episodes < 1 or episodes > 100000:
        raise ValueError("episodes must be between 1 and 100000")
    results: Dict[str, Dict[str, float]] = {}
    for kind in ("fixed", "adaptive"):
        rows = [episode(seed + index, kind) for index in range(episodes)]
        results[kind] = {
            metric: sum(row[metric] for row in rows) / episodes
            for metric in rows[0]
        }
    return {
        "experiment": "VISHN-VOIM-EXP-001",
        "seed": seed,
        "episodes": episodes,
        "environment": "synthetic; deterministic per seed",
        "results": results,
        "interpretation": (
            "Descriptive synthetic results only. No statistical significance, "
            "real-business validity, novelty or superiority claim is implied."
        ),
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--episodes", type=int, default=100)
    parser.add_argument("--seed", type=int, default=7)
    args = parser.parse_args()
    print(json.dumps(run(args.episodes, args.seed), indent=2))


if __name__ == "__main__":
    main()
