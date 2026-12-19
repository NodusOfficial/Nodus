"""Run a small synthetic business-operations episode."""
from __future__ import annotations

import json
from core import AdaptivePolicy, BusinessState, Commitment, Dependency, Evidence, IntelligenceSystem


def build_demo_state() -> BusinessState:
    return BusinessState(
        day=10,
        commitments={
            "renewal-104": Commitment(
                commitment_id="renewal-104",
                customer="Northstar Components",
                owner="account-owner-1",
                description="Complete renewal readiness review",
                due_day=12,
                value=24000.0,
                dependency_ids=("issue-77",),
            ),
            "delivery-208": Commitment(
                commitment_id="delivery-208",
                customer="Meridian Labs",
                owner="ops-owner-2",
                description="Confirm implementation milestone",
                due_day=18,
                value=12000.0,
            ),
        },
        dependencies={
            "issue-77": Dependency(
                dependency_id="issue-77",
                commitment_id="renewal-104",
                description="Resolve open service issue before renewal review",
            )
        },
        evidence=[
            Evidence("ev-1", "renewal-104", "due_day", "12", "contract_register", 9),
            Evidence("ev-2", "issue-77", "status", "open", "service_log", 10),
        ],
    )


def main() -> None:
    system = IntelligenceSystem(policy=AdaptivePolicy())
    state = build_demo_state()
    trace = []
    for _ in range(5):
        state, operation, verification = system.step(state)
        if operation is None:
            break
        trace.append({
            "operation": operation.operation_id,
            "kind": operation.kind,
            "rationale": operation.rationale,
            "verified": verification.passed if verification else False,
            "observed_effect": verification.observed_effect if verification else None,
        })
    print(json.dumps({
        "mode": "simulation_only",
        "trace": trace,
        "policy_memory": system.policy.snapshot(),
        "final_dependencies": {key: value.status for key, value in state.dependencies.items()},
        "final_commitments": {
            key: {"contact_review_recorded": value.contacted, "status": value.status}
            for key, value in state.commitments.items()
        },
        "external_actions": 0,
    }, indent=2))


if __name__ == "__main__":
    main()
