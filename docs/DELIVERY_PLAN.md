# NODUS — Delivery and Release Gates

## Product definition

**NODUS — Networked Operations, Decision & Understanding System.**

An integrated revenue intelligence and operations system that understands commercial environments, identifies opportunities, determines priorities and drives verified execution.

The customer gets one workspace and one Central Intelligence interface. The workspace—not a chatbot—is the primary product. Conversation is a secondary way to ask questions, set objectives and correct decisions. Customers do not see or manage the internal specialist workforce.

## Customer application

The signed-in workspace must make these immediately visible:
- Priorities.
- Opportunities.
- Risks.
- Recommended actions.
- Evidence and confidence basis.
- Business records and work history.

Workspace capabilities:
- Organization and membership.
- Clients, projects, tasks and opportunities.
- Business memory snapshots and operational events.
- Operations feed, recommendations and deliverables.
- Persistent Central Intelligence conversations.
- Feedback and work history.
- Plan, subscription and usage management.

## Internal intelligence

The five internal specialist systems are:
1. Memory.
2. Opportunity.
3. Risk.
4. Recommendation (including deterministic priority ranking).
5. Verification.

Central Intelligence is the orchestrator and the customer's point of contact. It interprets the business objective, composes the business context, delegates bounded micro-operations, supervises results, triggers rework when needed and delivers only accepted findings.

Standard execution is deterministic and source-grounded. Model-assisted planning and synthesis require explicit operator opt-in with `NODUS_ENABLE_MODEL_PLANNING=true`. Raw model output is not published directly.

## Implemented in the current rebuild branch

- Requested monorepo structure: `apps/website`, `apps/dashboard`, `apps/api`, six packages, `database` and `docs`.
- Public website rewritten around revenue intelligence and operational clarity. Internal specialist names are not used as the public product pitch.
- Isolated public demonstration uses the same deterministic analysis packages against fictional records.
- Supabase authentication, organization creation and tenant-scoped workspace.
- Client, project, task and opportunity CRUD plus bounded CSV import.
- Business memory snapshots with source identifiers and tenant checks.
- Opportunity detection: due follow-up, inactivity and explicit expansion signals.
- Risk detection: overdue tasks, neglected clients and stalled projects.
- Recommendation generation and deterministic priority scoring.
- Independent verification reloads source rows and checks tenant, field, observed value and rule contract before publication.
- Operations feed with evidence and verification metadata.
- Event-triggered analysis after record creation, edits and deletions for active paid workspaces.
- Hourly scheduled analysis endpoint with bounded organization and record limits.
- Persistent Central Intelligence conversations and basic deterministic business queries (record counts, record lists, current verified priorities).
- Objective-driven analysis through the same Central Intelligence route.
- Deliverable feedback categories and outcome records.
- Private `/factory` owner supervision route gated by `NODUS_ADMIN_EMAIL`.
- PayPal subscription checkout path, subscription records, webhook signature verification, entitlement synchronization and cancellation request.
- Subscription schema and conversation schema applied to the connected Supabase project through migrations `0009` and `0010`.
- Daily request safety caps: Free 5, Starter 10, Growth 30.
- Model-assisted planning and synthesis are off unless explicitly enabled.

## Current commercial model

- Free workspace: limited standard intelligence and a small daily request allowance.
- Starter: **$99/month** — workspace, business memory, client/project/task tracking, opportunity and risk detection, recommendations, verification and operations feed.
- Growth: **$299/month** — Starter plus expanded team capacity and advanced intelligence.

The daily limits above are temporary operational quotas, not a full monthly token-credit, overage or compute-cost system. Do not promise unmetered advanced inference. Do not create surprise charges.

## Payment implementation boundary

The app now uses recurring subscription checkout rather than manual PayPal.me references. Server-side code expects:
- PayPal client ID and secret.
- Starter and Growth plan IDs.
- Webhook ID.
- Sandbox/live environment setting.

Subscription status is changed only after webhook signature verification. Client-side redirect success does not grant paid access.

**Not yet live:** merchant eligibility, actual plan IDs, webhook registration against the deployed URL, sandbox and live transaction tests, failed-payment recovery, tax handling and production subscription acceptance.

PayPal's custom Subscriptions REST integration is documented as available to select partners, and INR is not supported for subscription billing. NODUS currently prices plans in USD. Confirm merchant eligibility before using this provider; otherwise a supported provider must be selected. Merchant onboarding and financial account ownership must be handled by an eligible adult account holder. Do not bypass provider age, identity or legal requirements.

## Honest limitations

- The specialist systems currently execute bounded deterministic analyses; this is not a general-purpose autonomous workforce.
- The engine only sees records entered or imported into the workspace. It cannot monitor disconnected CRM, ATS, email, calendar or messaging systems.
- Recruitment-specific candidate, job, interview and placement entities are not implemented.
- The current chat can answer basic questions from business records and launch a verified analysis cycle. It is not a general knowledge assistant.
- The private factory console provides operational visibility, but it is not yet a full production incident-management system.
- No real customer tenant or successful customer acceptance cycle has been recorded.
- No two-tenant adversarial isolation test has been completed.
- No production deployment or live payment transaction has been completed.
- Growth collaboration and member invitation workflows require final acceptance testing before those capabilities are marketed as complete.

## Constrained-resource deployment target

Preferred target remains Cloudflare Workers with the existing Supabase Postgres/Auth project. Keep model inference disabled by default and use deterministic analysis for routine work. Use bounded record batches, request caps, retries and schedule gates. Cloudflare free infrastructure is suitable for controlled preview/pilot traffic, not a production SLA or unlimited always-on inference. Supabase Free may pause inactive projects and does not provide production backup guarantees.

Do not upgrade infrastructure or incur model spend without explicit budget authorization.

## Release acceptance gates

1. Latest commit passes typecheck, unit tests and production builds.
2. Browser QA passes for website, signup, login, organization setup, workspace, chat, records, CSV import, feed, deliverables, feedback, billing and factory console.
3. A real customer organization signs up, verifies email and creates a workspace.
4. The customer enters source records and receives a business memory snapshot.
5. A real analysis cycle creates bounded specialist task receipts.
6. Opportunity and risk findings map to current source records.
7. Priority scoring is deterministic and explainable.
8. Verification rejects stale, mismatched and cross-tenant evidence.
9. Only accepted recommendations reach the operations feed.
10. User feedback is stored and demonstrably influences a subsequent cycle.
11. Scheduled and event-triggered work cannot duplicate active cycles or exceed configured budgets.
12. Two separate organizations cannot read or mutate each other's data.
13. Subscription checkout, webhook signature verification, entitlement activation, cancellation and failed-payment handling pass sandbox tests.
14. Cloudflare deployment is configured and smoke-tested without exposing service-role keys or payment secrets.
15. A repeatable customer demonstration uses truthful capabilities and known limitations.

## Release status

The rebuild is still in development and validation. Passing CI is necessary but not sufficient. Do not merge to `main`, call NODUS production-ready or claim all acceptance gates have passed until the evidence above exists.
