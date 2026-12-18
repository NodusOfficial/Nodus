# NODUS Product Directive

**Effective:** 15 December 2026  
**Product:** Business Intelligence, Execution & Assurance Infrastructure

## Product definition

NODUS maintains a verified picture of business reality and drives business-critical commitments toward completion. A commitment is an obligation or expected outcome whose failure has material business consequences: opportunity follow-up, proposal delivery, renewal, invoice collection, project milestone, service obligation or contractual requirement. The unified product combines business intelligence and supervised execution with the Aurelis governance and assurance control plane: organisation-scoped identity, policy evaluation, autonomy boundaries, evidence references and auditability. Its intended operating loop is observe → understand → decide → govern → execute → verify → learn. Each capability must be implemented and tested before it is represented as available.

NODUS is not sold as a chatbot, CRM, generic agent framework or dashboard. The customer buys operational continuity: fewer consequential commitments forgotten, earlier visibility into risk, clearer ownership, evidence-backed priorities and verified outcomes.

## Initial commercial focus

The first target is a B2B agency or managed-service provider managing recurring client relationships and multiple concurrent deliverables. Its buyer is the founder, operations lead or delivery lead who owns client retention and execution quality. The paid problem is fragmented accountability across proposals, renewals, client promises, project milestones and follow-through. NODUS should expose revenue- and trust-critical commitments before they are missed, show the evidence and owner, and move approved internal work toward a verified outcome. This is the initial wedge, not a claim that every agency or enterprise workflow is already supported.

## Aurelis governance and assurance

Aurelis is an integrated NODUS subsystem, not a second product. It evaluates action proposals through organisation-scoped policies and L1/L2/L3 autonomy tiers, records policy decisions and audit events, and preserves evidence references. Policy assessment is separate from execution. An L1 internal task can be created only after explicit owner/admin approval and a fresh policy check. Unknown actions remain L3; external actions remain non-executable until an authorised connector, approval state machine, provider receipt and post-condition verifier are implemented and tested.

See [AURELIS_CONTROL_PLANE.md](./AURELIS_CONTROL_PLANE.md) for the integrated control-plane implementation and its release boundary.

## Customer promise

Within 30 seconds of opening the workspace, an operator must be able to answer:

1. What matters now?
2. What is at risk?
3. What has been forgotten or is overdue?
4. What must happen next?
5. What business value is affected?

If the workspace cannot answer a question from current evidence, it must say **unknown / insufficient evidence** and identify the missing input. It must not fabricate a score, forecast or state.


## Event-driven intelligence and operational assets

NODUS is not a prompt-to-answer system. User prompts are one input source alongside business records, events, evidence, connected communications and scheduled analysis. The organization's persisted business state is authoritative.

The processing path is:

**Signals + Events + Evidence + Business Context + User Intent → Intelligence → Orchestration → Specialist Workers → Asset Generation → Verification → Persistence → Delivery → Continuous Maintenance.**

The Intelligence Console is a docked signal intake surface. It must not dominate Mission Control or replace the business operating interface.

The current MVP persists five organization-scoped assets in `public.operational_assets`:
- Commitment Map
- Execution Queue
- Risk Register
- Outcome Ledger
- Operational Memory

The current deterministic cycle assigns Memory, Opportunity, Risk, Recommendation and Verification workers. User statements remain unassessed unless corroborated by source records. Asset confidence remains null when there is no defensible confidence basis. See `docs/NODUS_INTELLIGENCE_ARCHITECTURE.md` for the implemented boundary and acceptance tests.

## Independent NODUS work planner

The current workspace includes a deterministic domain planner for common business objectives. It inspects organisation-scoped commitments, tasks, opportunities and projects; creates a structured draft with deliverables, work steps and evidence requirements; and can export the plan. A user may explicitly approve creating internal tasks from those steps. It does not call a hosted model, does not autonomously perform external actions and does not mark proposed work as completed. It is a bounded first intelligence capability, not the final NODUS Model UNO research ambition.

## Product acceptance rule

Every shipped feature must do at least one of the following:

- Identify a consequential commitment.
- Capture or update a commitment from attributable evidence.
- Verify a commitment or challenge its assumptions.
- Prioritize a commitment by business impact and risk.
- Advance an approved action toward completion.
- Record and verify an outcome.

If it does none of these, it is out of scope for the first product.

## Workspace architecture

The authenticated workspace opens to a populated Commitment Command Center, never an empty chat or decorative chart wall.

### Reality
Customers, opportunities, commitments, projects and risks: what exists and what the business has promised or expects.

### Execution
Overdue, endangered, blocked and high-impact commitments; accountable owner, deadline, next approved action and completion state.

### Intelligence
Supporting and contradicting evidence, source provenance, confidence, assumptions, verification status and forecast limitations.

Conversation is secondary and hidden by default. It may help an operator inspect or change the system, but it is not the product's primary interface.

## Core commitment record

A commitment has a stable identity and tenant; links to customer, project and opportunity; title and description; accountable owner; priority; business and revenue value; deadline; lifecycle status; confidence; risk; evidence; proposed and approved actions; outcome; and timestamps.

Commitments are not interchangeable with tasks. A task is an action. A commitment is the obligation or outcome that gives that action business meaning. Multiple actions may serve one commitment.

## Lifecycle

The lifecycle is:

`created → observed → assigned → active → blocked / escalated → completed → verified`

Transitions must be explicit and auditable. Completion records an outcome. Verification requires evidence. Contradicting evidence prevents verification until resolved. Cancelled commitments retain an audit trail and reason.

## Evidence contract

Every material belief must expose:

- What is claimed.
- Why NODUS believes it.
- Supporting evidence and source.
- Contradicting evidence.
- When the evidence was observed.
- Confidence and its basis.
- What remains unknown.
- Verification status.

An LLM may interpret evidence, but it cannot invent source records, raise confidence without evidence, override deterministic state, or mark an outcome verified by itself.

## Prioritization and metrics

Priority must account for business impact, risk, deadline proximity and evidence strength. Business impact is not subordinate to date ordering. The exact scoring model must be deterministic, documented, testable and versioned before it drives customer-facing ordering.

Do not display a metric until its numerator, denominator, time window, currency, source tables, missing-data treatment and calculation are defined.

### Metric definitions required before launch

- **Revenue Protected:** value attached to commitments that reached verified completion within the stated period and met the documented protection attribution rule. Never equate all closed/won pipeline with protected revenue.
- **Revenue At Risk:** value attached to open commitments meeting an explicit risk threshold. Show the risk rule and distinguish recorded value from forecast loss.
- **Critical Commitments:** count of open commitments meeting the documented criticality rule.
- **Commitments Completed:** count completed in the selected period; distinguish completed from verified.
- **Commitments Endangered:** count of open commitments whose deterministic risk assessment crosses the published threshold.
- **Health Score:** versioned measure of lifecycle condition, deadline state, evidence freshness and unresolved blockers.
- **Risk Score:** versioned measure of likelihood/severity indicators supported by observed data; not an ungrounded probability.
- **Confidence Score:** evidence-grounded confidence in the current commitment assessment, not the model's fluency.
- **Business Impact Score:** documented consequence of failure, with source and scale.
- **Revenue Impact Score:** recorded monetary exposure with currency, provenance and attribution; unknown values remain unknown.

If the required source data or definition is missing, display “Not available” rather than zero or an invented percentage.

## Customer assets

1. **Commitment Map:** connected business-critical obligations and relationships.
2. **Revenue Memory:** evidence and history associated with revenue commitments.
3. **Execution Queue:** highest-impact next actions, owners, blockers and approvals.
4. **Risk Register:** revenue and operational exposures with evidence and review state.
5. **Outcome Ledger:** completed and verified outcomes, with provenance and attribution.

These assets must be usable, exportable where appropriate, tenant-isolated and updated from durable records—not merely described in marketing copy.

## Execution and control

Internal recommendations may be created from evidence. External actions—messages, customer contact, contractual changes, payments, employee assignment or other consequential side effects—remain approval-gated and disabled unless a separately reviewed integration explicitly supports them. Every action needs an owner, authorization, idempotency protection, audit event and observable result.

## First-version scope

Prioritize the vertical that can produce a measurable customer outcome with the existing NODUS foundation: revenue-related commitments and sales follow-through. Expand to project, service, invoice and contractual commitments only after the same capture, evidence, execution and verification guarantees exist.

Do not claim email, CRM, meeting, calendar or document ingestion until each connector is implemented, authorized, tested and visible as a source in the ledger.

## Release gates

A first-version release is not accepted until:

1. A customer can sign in and sees a populated, useful command center based on their own workspace data.
2. Commitments can be created, updated and retrieved through authenticated tenant-scoped APIs.
3. Sales opportunities and existing operational tasks can be linked to commitments without silently treating every task as a commitment.
4. Evidence is persisted with source provenance; contradictory evidence is visible.
5. Prioritization is deterministic, documented and impact-aware.
6. Actions and state transitions are audited; completion and verification are distinct.
7. Two-tenant isolation, authorization, export, deletion and recovery are tested in the deployed environment.
8. A synthetic end-to-end customer journey passes in production.
9. Public claims match implemented capabilities; no fabricated metrics or unsupported autonomy.
10. A real pilot can measure baseline versus post-deployment missed/overdue commitments, time-to-follow-up, completion rate and verified business outcomes.

## Commercial test

A buyer pays when NODUS measurably reduces missed commitments, shortens time-to-action, improves follow-through, or makes material revenue/operational exposure visible early enough to act. A feature without a credible path to one of these outcomes does not ship.
