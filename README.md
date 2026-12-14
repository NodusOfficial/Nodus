# NODUS

**Business Operating Intelligence System**

NODUS turns business activity into verified operational decisions. It is not a chatbot, CRM, project tracker or generic agent collection. Those capabilities are subordinate to one connected operating system.

## Operating loop

`Observe → Remember → Understand → Infer → Verify → Prioritize → Recommend → Track outcomes → Learn`

The business generates signals through clients, projects, tasks, opportunities, activities, events and communications. NODUS connects those records in an organization-scoped business graph, maintains evolving memory, evaluates risk and opportunity, verifies findings against source records, then ranks the actions that matter now.

## What a workspace receives

- **Operational Briefing:** business health, priority opportunities, priority risks, recommended actions and recent changes.
- **Opportunity Intelligence:** follow-ups, stalled deals, conversion estimates and evidence.
- **Risk Intelligence:** overdue work, neglected relationships and delayed projects.
- **Client and Project Memory:** history, linked records, dependencies, communications and current understanding.
- **Probability Estimates:** prior, evidence, updated probability and model version for churn, delay, conversion, relationship strength and task completion.
- **Verified Recommendations:** rationale, source evidence, confidence, alternative explanation, verification status and a transparent priority breakdown.
- **Outcome Learning:** accepted, rejected, ignored and completed feedback; recorded outcomes influence future ranking.
- **Forecast Evaluation:** observable outcomes are compared with earlier estimates using Brier scores. Scores measure forecast error; they do not imply that the heuristic model is already calibrated.

The first authenticated screen is the Operational Briefing. NODUS does not require a conversation prompt to produce its scheduled intelligence.

## Intelligence system

The packages are bounded, testable systems:

- `memory-engine`: tenant-scoped business memory and graph relationships.
- `opportunity-engine`: follow-up and commercial opportunity detection.
- `risk-engine`: overdue tasks, neglected clients and stalled projects.
- `probability-engine`: Bayesian-style prior and likelihood-ratio updates, plus outcome evaluation.
- `recommendation-engine`: action generation, multi-factor priority scoring and feedback adjustments.
- `verification-engine`: independent source reload, tenant validation, rule and predicate checks, and alternative explanations.
- `orchestration-engine`: scheduled cycles, evidence publication, memory snapshots, probability persistence and operations-feed delivery.

The default reasoning path is deterministic and evidence-bound. Model-assisted planning is disabled unless an operator explicitly enables it. Unverified findings are not published.

## Business graph and integrations

Core records are linked with organization-scoped foreign keys. The memory layer materializes client, project, task, opportunity, event and communication relationships.

PostgreSQL models are in place for integration connections and external signals. They store credential references, not provider secrets. OAuth synchronization adapters for external providers are not represented as active until implemented and tested.

## Monorepo

- `apps/website`: public product site, contact flow and isolated synthetic demonstration.
- `apps/dashboard`: magic-link authentication, Operational Briefing, business workspace, memory, health, insights, access and private operator supervision.
- `apps/api`: shared API application.
- `packages/`: bounded intelligence and orchestration engines.
- `database/migrations`: PostgreSQL schema, tenant constraints, RLS policies, activation controls and outcome tracking.
- `scripts/`: Cloudflare runtime configuration and build support.

## Access model

Evaluation workspaces have limited manual operating capacity. Paid access uses direct PayPal.me payment. Starter is $99/month and Growth is $299/month. The customer pays the configured PayPal.me destination, then submits the payer email and transaction reference. An authorized operator checks the PayPal receipt and approves or rejects the request in private supervision. Approval activates the requested tier and scheduled intelligence. The PayPal.me destination is configured through the server-side PAYPAL_ME_URL environment variable; never commit a live payment destination or payment credentials to source control. No card details are collected by NODUS.

The private operator area can suspend or reactivate a manually activated workspace. Activation, settings changes and access-state changes are recorded in the audit trail.

## Local development

Requirements: Node.js 20.11+ and pnpm 10+.

1. Configure Supabase URL, publishable key and server-only service-role key.
2. Apply the ordered SQL files in `database/migrations`.
3. Configure Supabase Auth email delivery and redirect allow-list for the dashboard origin.
4. Set server-side secrets from `.env.example`; never expose service-role, access-code or email-provider secrets to client code.
5. Run `pnpm install`.
6. Start `pnpm dev:website` and `pnpm dev:dashboard` in separate terminals.

Cloudflare build configuration is generated by Vinext and completed by the scripts in `scripts/`. Runtime bindings include Supabase, manual access, Resend, Sentry and PostHog.

## Trust boundaries

- Every business record belongs to an organization; RLS and composite foreign keys enforce tenant boundaries.
- Confidence describes evidence quality, not the probability of commercial success.
- Probability priors and likelihood ratios are explicit heuristics. Forecast performance is measured as real outcomes arrive; no calibration claim is made without sufficient observations.
- Unsupported, stale, cross-tenant or contradictory findings are withheld.
- Communications and external signals are tenant-scoped. NODUS does not claim to monitor disconnected systems.
- Demo records are synthetic and isolated from customer workspaces.
- External integrations and consequential actions require explicit authorization and an execution record.

## Release state

The rebuild is on the `rebuild/nodus-operator-next-supabase` branch. Database migrations have been applied and security checks report no warnings. The current CI run is validating the latest implementation. The rebuild has not yet replaced the production deployment; Auth email delivery, redirect allow-list, runtime secrets and production browser acceptance remain deployment gates.
