# NODUS Technical Architecture

## Runtime stack

- Next.js App Router, TypeScript and Tailwind CSS.
- Shared shadcn-style UI primitives and Framer Motion transitions.
- Supabase Auth with passwordless magic links.
- Supabase PostgreSQL with Row Level Security and organization-scoped composite constraints.
- Cloudflare Workers through Vinext for application runtime and scheduled execution.
- Resend for server-side contact delivery.
- Sentry for error monitoring and PostHog for privacy-conscious product analytics.

Optional model-assisted planning is disabled by default. Deterministic rules, source reloads, state transitions and verification remain authoritative.

## Monorepo

```
apps/website
apps/dashboard
apps/api
packages/memory-engine
packages/opportunity-engine
packages/risk-engine
packages/probability-engine
packages/recommendation-engine
packages/verification-engine
packages/orchestration-engine
database/migrations
scripts
docs
```

## Operating data flow

```
Business signals
  → tenant-scoped business graph
  → evolving memory snapshot
  → opportunity and risk inference
  → probability estimates
  → independent verification
  → multi-factor priority ranking
  → operations feed
  → recorded outcomes
  → feedback and forecast evaluation
```

## Core data model

Every customer-owned record includes `organization_id`. Composite foreign keys keep relationships inside the same organization. RLS separates tenant access. The graph connects clients, projects, tasks, opportunities, communications and events.

Integration connection records store provider metadata and credential references only. Provider secrets remain in server-side secret storage. External signal ingestion is restricted to trusted server-side execution.

## Continuous execution

Cloudflare Cron checks active, manually activated organizations. Each organization runs at its configured analysis interval. A cycle loads business records and communications, builds memory, calculates probabilities, verifies candidates against current source rows, publishes only verified recommendations and records outcomes.

## Trust boundaries

- Model output is never published as evidence.
- A recommendation requires a resolvable source, tenant match, rule match and predicate match.
- Confidence is evidence confidence, not a calibrated success probability.
- Probability estimates use explicit priors and likelihood ratios. Observed outcomes are evaluated with Brier scores.
- External integrations and consequential actions require explicit authorization and an execution record.
- The public demonstration uses synthetic records only.

## Runtime configuration

See `.env.example`. Service-role keys, Resend keys and operator allowlists are server-side secrets. PAYPAL_ME_URL is a server-side payment destination setting; public analytics keys and the dashboard origin are runtime configuration.
