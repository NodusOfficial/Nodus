"""Contract tests for the VOIM EXP-001 prototype."""
import unittest

from core import (
    AdaptivePolicy,
    BusinessState,
    Commitment,
    Dependency,
    Evidence,
    FixedPriorityPolicy,
    IntelligenceSystem,
    Operation,
    OutcomeVerifier,
)


def sample_state():
    return BusinessState(
        day=4,
        commitments={
            "c-1": Commitment(
                commitment_id="c-1",
                customer="Example Co",
                owner="owner-1",
                description="Renewal review",
                due_day=5,
                value=1000,
                dependency_ids=("d-1",),
            )
        },
        dependencies={
            "d-1": Dependency("d-1", "c-1", "Resolve support issue")
        },
        evidence=[
            Evidence("e-1", "c-1", "due_day", "5", "contract_record", 1),
            Evidence("e-2", "d-1", "status", "open", "support_record", 4),
        ],
    )


class WorldModelTests(unittest.TestCase):
    def test_detects_open_dependency_and_due_soon(self):
        from core import WorldModel
        signals = WorldModel().analyze(sample_state())
        kinds = {signal.kind for signal in signals}
        self.assertEqual(kinds, {"blocked_dependency", "due_soon"})

    def test_rejects_unknown_dependency(self):
        state = sample_state()
        state.commitments["c-1"] = Commitment(
            "c-1", "Example Co", "owner-1", "Renewal", 5, 1000,
            dependency_ids=("missing",),
        )
        with self.assertRaises(ValueError):
            from core import WorldModel
            WorldModel().analyze(state)


class ExecutionTests(unittest.TestCase):
    def test_operation_is_verified_against_state_transition(self):
        system = IntelligenceSystem(FixedPriorityPolicy())
        before = sample_state()
        after, operation, result = system.step(before)
        self.assertIsNotNone(operation)
        self.assertTrue(result.passed)
        self.assertEqual(after.dependencies["d-1"].status, "resolved")
        self.assertEqual(before.dependencies["d-1"].status, "open")

    def test_executor_is_idempotent(self):
        state = sample_state()
        operation = Operation(
            "resolve:d-1", "resolve_dependency", "c-1", 0.9,
            "test", ("e-2",), "dependency:d-1=resolved",
        )
        system = IntelligenceSystem()
        once = system.fabric.execute(state, operation)
        twice = system.fabric.execute(once, operation)
        self.assertEqual(once.dependencies, twice.dependencies)
        self.assertEqual(twice.completed_operations.count("resolve:d-1"), 1)

    def test_verifier_rejects_no_change(self):
        state = sample_state()
        operation = Operation(
            "resolve:d-1", "resolve_dependency", "c-1", 0.9,
            "test", ("e-2",), "dependency:d-1=resolved",
        )
        result = OutcomeVerifier().verify(state, state, operation)
        self.assertFalse(result.passed)


class AdaptationTests(unittest.TestCase):
    def test_policy_updates_only_when_observed(self):
        policy = AdaptivePolicy(learning_rate=0.5, exploration=0)
        operation = Operation("x", "resolve_dependency", "c-1", 0.8, "test", (), "effect")
        self.assertEqual(policy.snapshot(), {})
        policy.observe(operation, 1.0)
        self.assertEqual(policy.snapshot()["resolve_dependency"]["value"], 0.5)
        self.assertEqual(policy.snapshot()["resolve_dependency"]["observations"], 1)

    def test_system_records_verified_reward(self):
        policy = AdaptivePolicy(exploration=0)
        system = IntelligenceSystem(policy)
        _, operation, verification = system.step(sample_state())
        self.assertTrue(verification.passed)
        self.assertEqual(policy.snapshot()[operation.kind]["observations"], 1)


if __name__ == "__main__":
    unittest.main()
