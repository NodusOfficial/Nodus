# NODUS Operator — Delivery and Acceptance Gates

## Product acceptance
- Exactly five specialist agents: Memory, Opportunity, Risk, Recommendation, Verification.
- Central Intelligence creates durable agent tasks, records input/output hashes and receipts, supervises findings against the memory snapshot, and controls publication.
- Opportunity and Risk work can execute concurrently in bounded micro-batches.
- Verification reloads current source rows and checks tenant, source field, observed value and rule contract.
- Only accepted recommendations enter the operations feed.
- Source edits/deletions withdraw affected published recommendations until a fresh cycle verifies them again.
- Recommendation-to-task conversion is idempotent.
- Every user/system operation is recorded in an append-only activity log.

## Implemented in the rebuild branch
- React/Next.js/TypeScript/Tailwind monorepo with shadcn-style UI primitives.
- Public website and pricing.
- Supabase Auth sign-up, confirmation, sign-in and sign-out.
- Transactional organization creation.
- Client, project, task and opportunity CRUD.
- CSV import (maximum 500 rows per file).
- Event-triggered analysis after record changes.
- Scheduled analysis service with an hourly Vercel Cron route and per-organization interval gate.
- Isolated illustrative demo that executes the same specialist engine packages.
- Operations execution history and receipts.
- Operations feed, evidence details and deliverables actions.
- Manual PayPal.me payment request and operator verification.
- OpenAI used only to summarize verified findings; deterministic fallback works without an API key.
- Tenant RLS: customers can manage their business records but cannot write agent runs, verified recommendations, operations feed, or payment verification outcomes.

## Required external configuration before a live customer pilot
1. Create a Supabase project and apply migrations in numeric order from database/migrations.
2. Configure Supabase Auth email confirmation and redirect URL to the dashboard /auth/confirm route.
3. Set server-side and public Supabase environment variables on the dashboard and API projects.
4. Set SUPABASE_SERVICE_ROLE_KEY only in server-side project environments; never expose it to the browser.
5. Set OPENAI_API_KEY and optionally OPENAI_MODEL.
6. Set CRON_SECRET for the scheduled API project.
7. Set NODUS_ADMIN_EMAIL for the private payment-verification operator.
8. Set NEXT_PUBLIC_PAYPAL_ME_URL to the actual PayPal.me URL. Payment is manually verified; there is no automated PayPal subscription or webhook integration.
9. Configure NEXT_PUBLIC_CONTACT_EMAIL=dhairytopia@gmail.com.
10. Connect website, dashboard and API projects to an eligible commercial hosting team and set their root directories to apps/website, apps/dashboard and apps/api.

## Pilot limitations that must be disclosed
- No CRM, email, WhatsApp, calendar, ATS or external communication integration is implemented yet.
- The system analyzes the business records customers enter or import. It cannot observe systems that are not connected.
- The initial data model is generic service-business records, not a complete ATS schema with candidate/job/interview/placement entities.
- The current specialist engines use deterministic, explainable rules. OpenAI does not decide facts, invent evidence or execute external actions.
- OpenAI-generated executive summaries are presentation text only; verified structured findings remain authoritative.
- CSV import is the initial bulk-onboarding path. External connectors require separate OAuth/API integrations and customer authorization.
- The demo uses illustrative records and must never be represented as a live customer workspace.

## Release gates
- TypeScript, specialist-engine tests and all three Next.js production builds pass in GitHub Actions.
- Supabase migrations are applied and RLS policies are tested against separate organizations.
- A fresh user can sign up, confirm email, create a workspace, import records, and view analysis.
- A live cycle is observed in Supabase with all five agents, microtask receipts, verification results and published feed records.
- A changed or deleted source record withdraws stale recommendations.
- A verified recommendation can be converted to one tracked task only.
- Scheduled and event-triggered cycles are observed without duplicate concurrent runs.
- Browser-level smoke tests pass for website, signup, workspace, CRUD, CSV, demo, operations and billing.
- Vercel production deployment is performed only after commercial-plan eligibility and all environment variables are confirmed.
