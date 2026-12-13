# Technical Architecture

## Approved toolkit
Frontend: React, Next.js, TypeScript, Tailwind CSS, shadcn/ui. Backend: Next.js API routes and TypeScript. Database: Supabase PostgreSQL. Auth: Supabase Auth. AI: OpenAI API for bounded synthesis over verified facts; deterministic rules remain authoritative. Contact: dhairytopia@gmail.com. Payments: PayPal.me with manual verification. Hosting: Vercel.

## Monorepo
```
apps/website
apps/dashboard
apps/api
packages/memory-engine
packages/opportunity-engine
packages/risk-engine
packages/recommendation-engine
packages/verification-engine
packages/orchestration-engine
database
docs
```

## Data flow
Business records and events are persisted in Supabase. Central Intelligence creates a durable cycle and scoped agent tasks. Memory Agent creates a validated snapshot. Opportunity and Risk Agents analyze independently. Recommendation Agent converts findings into action candidates. Verification Agent reloads source rows and checks each candidate. Central Intelligence publishes only accepted recommendations into the operations feed.

## Separation of concerns
Specialist packages contain bounded domain logic and no customer-facing UI. Orchestration owns assignment, execution order, retries, dependencies, cycle state and synthesis. API routes enforce auth, organization membership, validation and rate limits. Supabase RLS protects tenant data. Service-role credentials are server-only. OpenAI receives minimum necessary verified context and cannot create evidence or override verification.

## Scheduling and events
Event-driven record changes enqueue idempotent analysis. Scheduled monitoring scans eligible organizations. Cycles must be tenant-scoped, bounded, observable and recoverable after interruption.

## Security
Every tenant row carries organization_id. API handlers derive tenant identity from authenticated membership, not an untrusted request body. CSV imports validate headers, row counts, types and tenant ownership. Audit logs record actor, operation, source, result and timestamp.
