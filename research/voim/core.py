"""A bounded, LLM-free operational intelligence prototype.

The module separates world-state representation, planning, execution and
verification. It performs simulation only; no external side effects exist.
"""
from __future__ import annotations

from dataclasses import dataclass, field, replace
from typing import Dict, Iterable, List, Mapping, Optional, Protocol, Sequence, Tuple
import math


@dataclass(frozen=True)
class Evidence:
    evidence_id: str
    subject_id: str
    predicate: str
    value: str
    source: str
    observed_day: int
    confidence: float = 1.0

    def __post_init__(self) -> None:
        if not self.evidence_id or not self.subject_id or not self.source:
            raise ValueError("Evidence requires an id, subject and source")
        if not 0.0 <= self.confidence <= 1.0:
            raise ValueError("Evidence confidence must be between 0 and 1")


@dataclass(frozen=True)
class Dependency:
    dependency_id: str
    commitment_id: str
    description: str
    status: str = "open"

    def __post_init__(self) -> None:
        if self.status not in {"open", "resolved"}:
            raise ValueError("Dependency status must be open or resolved")


@dataclass(frozen=True)
class Commitment:
    commitment_id: str
    customer: str
    owner: str
    description: str
    due_day: int
    value: float
    status: str = "open"
    dependency_ids: Tuple[str, ...] = ()
    contacted: bool = False

    def __post_init__(self) -> None:
        if not self.commitment_id or not self.owner:
            raise ValueError("Commitment requires an id and owner")
        if self.value < 0 or not math.isfinite(self.value):
            raise ValueError("Commitment value must be finite and non-negative")
        if self.status not in {"open", "completed", "cancelled"}:
            raise ValueError("Unsupported commitment status")


@dataclass
class BusinessState:
    day: int
    commitments: Dict[str, Commitment]
    dependencies: Dict[str, Dependency]
    evidence: List[Evidence] = field(default_factory=list)
    completed_operations: List[str] = field(default_factory=list)

    def validate(self) -> None:
        if self.day < 0:
            raise ValueError("Business day cannot be negative")
        for key, item in self.commitments.items():
            if key != item.commitment_id:
                raise ValueError("Commitment dictionary key mismatch")
            missing = set(item.dependency_ids) - set(self.dependencies)
            if missing:
                raise ValueError(f"Unknown dependencies for {key}: {sorted(missing)}")
        for key, item in self.dependencies.items():
            if key != item.dependency_id:
                raise ValueError("Dependency dictionary key mismatch")

    def clone(self) -> "BusinessState":
        return BusinessState(
            day=self.day,
            commitments=dict(self.commitments),
            dependencies=dict(self.dependencies),
            evidence=list(self.evidence),
            completed_operations=list(self.completed_operations),
        )


@dataclass(frozen=True)
class RiskSignal:
    commitment_id: str
    kind: str
    severity: float
    explanation: str
    evidence_ids: Tuple[str, ...]


@dataclass(frozen=True)
class Operation:
    operation_id: str
    kind: str
    commitment_id: str
    priority: float
    rationale: str
    evidence_ids: Tuple[str, ...]
    expected_effect: str


@dataclass(frozen=True)
class VerificationResult:
    operation_id: str
    passed: bool
    expected_effect: str
    observed_effect: str
    evidence_ids: Tuple[str, ...]
    reason: str


class Policy(Protocol):
    def choose(self, candidates: Sequence[Operation]) -> Operation: ...
    def observe(self, operation: Operation, reward: float) -> None: ...


class WorldModel:
    """Derives an explicit, inspectable view from supplied business facts."""

    def analyze(self, state: BusinessState) -> List[RiskSignal]:
        state.validate()
        signals: List[RiskSignal] = []
        for commitment in state.commitments.values():
            if commitment.status != "open":
                continue
            open_dependencies = [
                state.dependencies[item_id]
                for item_id in commitment.dependency_ids
                if state.dependencies[item_id].status != "resolved"
            ]
            dependency_evidence = tuple(
                e.evidence_id for e in state.evidence
                if e.subject_id in {commitment.commitment_id, *(d.dependency_id for d in open_dependencies)}
            )
            if open_dependencies:
                signals.append(RiskSignal(
                    commitment_id=commitment.commitment_id,
                    kind="blocked_dependency",
                    severity=min(1.0, 0.65 + 0.1 * len(open_dependencies)),
                    explanation="One or more recorded dependencies remain open.",
                    evidence_ids=dependency_evidence,
                ))
            days_left = commitment.due_day - state.day
            if days_left < 0:
                severity = 1.0
                kind = "overdue"
            elif days_left <= 2:
                severity = 0.85 if days_left <= 1 else 0.7
                kind = "due_soon"
            else:
                severity = 0.0
                kind = "not_imminent"
            if severity:
                due_evidence = tuple(
                    e.evidence_id for e in state.evidence
                    if e.subject_id == commitment.commitment_id and e.predicate == "due_day"
                )
                signals.append(RiskSignal(
                    commitment_id=commitment.commitment_id,
                    kind=kind,
                    severity=severity,
                    explanation=f"Recorded deadline is {days_left} day(s) from the current state.",
                    evidence_ids=due_evidence,
                ))
        return signals


class Planner:
    """Turns risks into bounded operations; it does not execute them."""

    def propose(self, state: BusinessState, signals: Sequence[RiskSignal]) -> List[Operation]:
        by_commitment: Dict[str, List[RiskSignal]] = {}
        for signal in signals:
            by_commitment.setdefault(signal.commitment_id, []).append(signal)

        operations: List[Operation] = []
        for commitment_id, related in by_commitment.items():
            commitment = state.commitments[commitment_id]
            open_dependencies = [
                state.dependencies[dep_id]
                for dep_id in commitment.dependency_ids
                if state.dependencies[dep_id].status != "resolved"
            ]
            blocked = any(s.kind == "blocked_dependency" for s in related)
            urgent = max((s.severity for s in related), default=0.0)
            refs = tuple(dict.fromkeys(e for signal in related for e in signal.evidence_ids))

            if blocked:
                for dependency in open_dependencies:
                    operations.append(Operation(
                        operation_id=f"resolve:{dependency.dependency_id}",
                        kind="resolve_dependency",
                        commitment_id=commitment_id,
                        priority=min(1.0, urgent + 0.15),
                        rationale=f"Resolve prerequisite: {dependency.description}",
                        evidence_ids=refs,
                        expected_effect=f"dependency:{dependency.dependency_id}=resolved",
                    ))
            if not commitment.contacted and any(s.kind in {"overdue", "due_soon"} for s in related):
                operations.append(Operation(
                    operation_id=f"review-contact:{commitment_id}",
                    kind="record_contact_review",
                    commitment_id=commitment_id,
                    priority=urgent,
                    rationale="A human operator should review customer contact before the deadline.",
                    evidence_ids=refs,
                    expected_effect=f"commitment:{commitment_id}=contact_review_recorded",
                ))
        return sorted(operations, key=lambda item: (-item.priority, item.operation_id))


class FixedPriorityPolicy:
    """Transparent baseline: fixed action-kind ordering, then urgency."""

    ORDER = {"resolve_dependency": 2, "record_contact_review": 1}

    def choose(self, candidates: Sequence[Operation]) -> Operation:
        if not candidates:
            raise ValueError("No candidate operations")
        return max(candidates, key=lambda op: (self.ORDER.get(op.kind, 0), op.priority, op.operation_id))

    def observe(self, operation: Operation, reward: float) -> None:
        return None


class AdaptivePolicy:
    """Small incremental action-value learner for the EXP-001 hypothesis.

    This is an epsilon-greedy contextual-light baseline, not a general
    intelligence model. Context is represented by operation kind and urgency.
    """

    def __init__(self, learning_rate: float = 0.25, exploration: float = 0.08) -> None:
        if not 0 < learning_rate <= 1:
            raise ValueError("learning_rate must be in (0, 1]")
        if not 0 <= exploration <= 1:
            raise ValueError("exploration must be in [0, 1]")
        self.learning_rate = learning_rate
        self.exploration = exploration
        self.values: Dict[str, float] = {}
        self.counts: Dict[str, int] = {}
        self._steps = 0

    def choose(self, candidates: Sequence[Operation]) -> Operation:
        if not candidates:
            raise ValueError("No candidate operations")
        self._steps += 1
        # Deterministic exploration schedule keeps experiments reproducible.
        explore = (self._steps % max(1, round(1 / max(self.exploration, 1e-9))) == 0)
        if explore and len(candidates) > 1:
            return sorted(candidates, key=lambda op: (op.kind, op.operation_id))[-1]
        return max(
            candidates,
            key=lambda op: (
                self.values.get(op.kind, 0.0) + 0.15 * op.priority,
                op.priority,
                op.operation_id,
            ),
        )

    def observe(self, operation: Operation, reward: float) -> None:
        if not math.isfinite(reward):
            raise ValueError("Reward must be finite")
        old = self.values.get(operation.kind, 0.0)
        self.values[operation.kind] = old + self.learning_rate * (reward - old)
        self.counts[operation.kind] = self.counts.get(operation.kind, 0) + 1

    def snapshot(self) -> Mapping[str, Mapping[str, float]]:
        return {
            kind: {"value": value, "observations": self.counts[kind]}
            for kind, value in sorted(self.values.items())
        }


class MicroOperationFabric:
    """Allowlisted simulated executors."""

    def execute(self, state: BusinessState, operation: Operation) -> BusinessState:
        if operation.operation_id in state.completed_operations:
            return state.clone()  # idempotent replay
        next_state = state.clone()
        if operation.kind == "resolve_dependency":
            dependency_id = operation.operation_id.removeprefix("resolve:")
            dependency = next_state.dependencies.get(dependency_id)
            if dependency is None or dependency.commitment_id != operation.commitment_id:
                raise ValueError("Operation does not resolve a known dependency")
            next_state.dependencies[dependency_id] = replace(dependency, status="resolved")
        elif operation.kind == "record_contact_review":
            commitment = next_state.commitments.get(operation.commitment_id)
            if commitment is None:
                raise ValueError("Unknown commitment")
            next_state.commitments[operation.commitment_id] = replace(commitment, contacted=True)
        else:
            raise ValueError(f"Operation kind is not allowlisted: {operation.kind}")
        next_state.completed_operations.append(operation.operation_id)
        return next_state


class OutcomeVerifier:
    """Checks state transitions independently of executor self-report."""

    def verify(self, before: BusinessState, after: BusinessState, operation: Operation) -> VerificationResult:
        if operation.kind == "resolve_dependency":
            dependency_id = operation.operation_id.removeprefix("resolve:")
            passed = (
                dependency_id in before.dependencies
                and dependency_id in after.dependencies
                and before.dependencies[dependency_id].status != "resolved"
                and after.dependencies[dependency_id].status == "resolved"
            )
            observed = f"dependency:{dependency_id}={after.dependencies.get(dependency_id).status if dependency_id in after.dependencies else 'missing'}"
        elif operation.kind == "record_contact_review":
            item = after.commitments.get(operation.commitment_id)
            passed = item is not None and item.contacted
            observed = f"commitment:{operation.commitment_id}={'contact_review_recorded' if passed else 'not_recorded'}"
        else:
            passed = False
            observed = "unsupported_operation"
        return VerificationResult(
            operation_id=operation.operation_id,
            passed=passed,
            expected_effect=operation.expected_effect,
            observed_effect=observed,
            evidence_ids=operation.evidence_ids,
            reason="Observed state transition matches the expected effect." if passed else "Expected state transition was not observed.",
        )


class IntelligenceSystem:
    """End-to-end bounded operational loop with explicit verification."""

    def __init__(self, policy: Optional[Policy] = None) -> None:
        self.world_model = WorldModel()
        self.planner = Planner()
        self.fabric = MicroOperationFabric()
        self.verifier = OutcomeVerifier()
        self.policy: Policy = policy or FixedPriorityPolicy()

    def step(self, state: BusinessState) -> Tuple[BusinessState, Optional[Operation], Optional[VerificationResult]]:
        signals = self.world_model.analyze(state)
        candidates = self.planner.propose(state, signals)
        if not candidates:
            return state.clone(), None, None
        operation = self.policy.choose(candidates)
        next_state = self.fabric.execute(state, operation)
        verification = self.verifier.verify(state, next_state, operation)
        # Reward is issued only after independent verification.
        reward = 1.0 if verification.passed else -1.0
        self.policy.observe(operation, reward)
        return next_state, operation, verification
