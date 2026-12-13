# NODUS

**Networked Operations, Decision & Understanding System**

An integrated revenue intelligence and operations system that understands commercial environments, identifies opportunities, determines priorities and drives verified execution.

NODUS helps service businesses stay on top of opportunities, risks, clients, projects and priorities. Customers use one operational workspace and one Central Intelligence interface. They do not prompt or manage internal specialist systems.

## Product experience

A customer signs in and sees:
- Current priorities, opportunities, risks and recommended actions.
- Clients, projects, tasks and opportunities in one business workspace.
- Business memory built from source records and operational activity.
- Recommendations with rationale, evidence, confidence basis and verification status.
- A persistent conversation with Central Intelligence for questions, corrections and objectives.
- Work history, deliverables, billing and usage.

Central Intelligence is the customer's point of contact. It knows NODUS's operating job; the customer supplies business context, goals and corrections. The internal workforce performs bounded analysis behind the interface.

## Intelligence architecture

The six packages below follow the requested product skeleton. The five specialist systems remain internal; Central Intelligence supervises them.

- `memory-engine`: tenant-scoped business memory and source normalization.
- `opportunity-engine`: due follow-ups, inactive opportunities and explicit expansion signals.
- `risk-engine`: overdue tasks, neglected clients and stalled projects.
- `recommendation-engine`: deterministic action generation and priority scoring.
- `verification-engine`: independent source reload, tenant check, field/value match and output validation.
- `orchestration-engine`: Central Intelligence, objective planning, bounded micro-operations, retries, execution receipts, rework supervision and result synthesis.

Raw model output is never published directly. The standard operating path is:

`Business records → Memory → Opportunity/Risk analysis → Priority ranking → Recommendations → Independent verification → Operations feed`

Model-assisted planning and synthesis are disabled unless the operator explicitly enables them. Deterministic rules, state transitions, source validation and priority scoring remain the default.

## Monorepo

- `apps/website`: public product website and isolated demonstration.
- `apps/dashboard`: authentication, customer workspace, Central Intelligence conversation, operations feed, records and billing.
- `apps/api`: internal API application.
- `packages/`: six intelligence and orchestration packages.
- `database/migrations`: PostgreSQL schema and security policies.
- `docs/`: operating model, delivery gates and system documentation.

## Plans

- **Free workspace:** bounded standard intelligence and a small daily request allowance.
- **Starter — $99/month:** business workspace, memory, client/project/task tracking, opportunity and risk detection, recommendations, verification and operations feed.
- **Growth — $299/month:** Starter plus expanded team capacity and advanced intelligence.

The current application enforces daily request caps: Free 5, Starter 10, Growth 30. These are safety limits, not a complete token-credit or overage meter. They are configurable product limits and must be reviewed before public commercial launch.

## Billing

The application now contains a PayPal Subscriptions checkout path, subscription state records, signed-webhook verification, plan entitlements and cancellation handling. Manual PayPal.me payment verification has been retired from the customer application.

Checkout is not live until an eligible merchant account has active subscription plans and the server-side credentials, plan IDs and webhook ID are configured. PayPal's custom Subscriptions REST integration is limited to select partners; verify merchant eligibility before relying on it. NODUS prices are USD. Never expose payment secrets in client code.

## Local development

Requirements: Node.js 20.11+ and pnpm 10+.

1. Configure Supabase URL, publishable/anon key and server-only service-role key.
2. Apply the migrations in `database/migrations`.
3. Configure Auth redirect URLs for the dashboard.
4. Copy `.env.example` into the relevant app environments and set secrets only in the server environment.
5. Run `pnpm install`.
6. Start `pnpm dev:website` and `pnpm dev:dashboard` in separate terminals.

## Trust boundaries

- Confidence is an evidence-completeness score, not a calibrated probability of commercial success.
- Recommendations retain source identifiers, observed values, rule identifiers and verification outcomes.
- Unsupported, stale or contradictory findings are withheld.
- Customer data is organization-scoped with Row Level Security.
- NODUS does not claim to monitor disconnected CRM, ATS, email, calendar or messaging systems.
- External communications and consequential actions require explicit authorization and an execution receipt.
- Demo data is fictional and isolated from customer workspaces.

## Release status

The rebuild is under active validation. Passing CI does not equal production readiness. A real tenant, cross-tenant isolation test, browser acceptance test, verified payment checkout and production deployment are still required before NODUS is represented as client-ready.
