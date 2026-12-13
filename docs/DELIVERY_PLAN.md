# NODUS Operator — Delivery and Acceptance Gates

## Product definition
NODUS is the AI operating layer for a business: one Central Intelligence system coordinating five bounded specialist operators to turn business records into verified priorities and tracked internal actions.

## Implemented in the rebuild branch
- One integrated customer application in `apps/dashboard`: public website for signed-out visitors, live demonstration, authentication, and the private workspace on the same origin.
- Five specialist engines: Memory, Opportunity, Risk, Recommendation and Verification. Central Intelligence is the orchestrator, not a sixth agent.
- Business memory snapshots, durable agent microtasks, run receipts, input/output hashes, bounded retries and explicit failure states.
- Opportunity and Risk operators execute concurrently in bounded micro-batches.
- Central Intelligence supervises rule IDs, tenant ownership, source rows, observed fields and output contracts.
- Verification independently reloads current source records. Only accepted recommendations are published.
- Event-triggered analysis after record creation, updates, deletion and CSV import.
- Hourly scheduled analysis endpoint at `/api/cron`, gated by `CRON_SECRET`, paid access and each workspace's configured interval.
- Client, project, task and opportunity CRUD; CSV import up to 500 records; recommendation feedback; recommendation-to-task conversion; execution history and deliverables.
- Manual PayPal.me payment request and private operator verification. There is no automated subscription checkout or webhook.
- Isolated public demo executes the same deterministic specialist packages against fictional sample records. It does not touch customer workspaces.
- OpenAI is limited to summarizing verified findings. The deterministic findings and evidence remain authoritative; the system has a deterministic fallback if the API key is absent.
- Supabase Auth, organization creation RPC, tenant RLS and explicit authenticated Data API grants.
- Membership helper and privileged workspace creation live in the non-exposed `private` schema. Security advisor currently reports no findings.

## Database
Apply `database/migrations/0001_core.sql` through `0007_private_workspace_creation.sql` in numeric order. The connected Supabase project already has these migrations applied and the core tables verified. A security advisor scan returned no findings after the private-schema hardening.

The database currently has no customer accounts or organizations. That is intentional: the first real user must sign up and create a workspace. No fake customer records have been inserted.

## Single-app deployment
Deploy the integrated application from the monorepo with the Vercel root directory set to `apps/dashboard`. This one app serves the public product website, live demo, authentication, workspace, API routes and hourly cron endpoint. Do not point the existing legacy Vercel project at this branch without first correcting its repository link and framework settings.

Required environment variables:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` — server-side only; never expose in browser code or `NEXT_PUBLIC_*` variables.
- `CRON_SECRET`
- `NODUS_ADMIN_EMAIL`
- `NEXT_PUBLIC_PAYPAL_ME_URL`
- `OPENAI_API_KEY` — optional; deterministic fallback remains available.
- `OPENAI_MODEL` — optional.
- `NEXT_PUBLIC_CONTACT_EMAIL` — optional; defaults to dhairytopia@gmail.com.

Configure the deployed application URL and `/auth/confirm` redirect in Supabase Auth. Keep the service-role key exclusively in server-side deployment secrets.

## Pilot limitations — disclose these
- The system analyzes records customers enter or import. It cannot observe external systems that have not been connected.
- CRM, ATS, email, WhatsApp, calendar and external messaging integrations are not implemented.
- The initial schema is generic service-business data, not a complete ATS schema with candidate, job, interview and placement entities.
- For recruitment teams, the current model can represent client accounts, active searches as projects, placement opportunities and follow-up tasks. It does not provide candidate tracking or ATS synchronization.
- The specialist engines currently use deterministic, explainable rules. OpenAI does not decide facts, create evidence or execute external actions.
- The demo uses fictional sample data and must never be represented as a live customer workspace.
- External actions and consequential changes require human approval; no autonomous customer messaging is enabled.

## Release gates still outstanding
- Latest GitHub Actions run must pass typecheck, tests and all production builds after the integrated public/workspace changes.
- Hosting must be connected to the official `NodusOfficial/Nodus` repository and an eligible commercial plan. The currently linked Vercel project points to the older `DT-09/Nodus` repository and has no environment variables configured.
- Configure all environment variables and Supabase Auth redirect URLs.
- A real user must sign up, confirm email, create a workspace and enter/import records.
- Observe one real Supabase cycle with five agents, microtask receipts, verification results and published feed records.
- Test tenant isolation with two separate accounts/organizations.
- Test stale recommendation withdrawal after source edits/deletion.
- Test idempotent recommendation-to-task conversion.
- Test event-triggered and scheduled cycles without duplicate concurrent runs.
- Complete browser-level smoke tests for public site, demo, signup, workspace, CRUD, CSV, operations, deliverables and billing.
