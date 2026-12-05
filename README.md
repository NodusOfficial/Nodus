# NODUS

**NODUS is a platform-independent business operating intelligence and supervised execution system.**

It builds a persistent operating picture from a company's context and data, identifies what needs attention, proposes work, routes consequential actions through approval, and records outcomes. It is not tied to Shopify or any single commerce, CRM, accounting or project-management platform.

## Implemented foundation

- Public NODUS website and validated enquiry intake.
- Cloudflare Pages advanced-mode Worker with D1 persistence and Workers AI.
- Founder-only operations console at `/founder.html`.
- Lead and sales pipeline management, follow-up fields and sales summaries.
- Persistent founder-entered business memory.
- AI-assisted business planning and sales pipeline review, with structured output and persisted run history.
- Generic CSV dataset import, row storage, deterministic column profiling and optional AI interpretation.
- Internal task management and a supervised approval queue.
- An allowlisted action executor for two internal operations: create a task and update a task. These actions execute only after founder approval and are recorded in an audit table.

## Product boundary

This is a **founder-controlled product preview**, not a production multi-tenant SaaS. The current action executor performs internal D1 task operations only. It does not send email, contact customers, sign contracts, move money, modify external systems or run arbitrary code.

Customer identity, organisation membership, tenant isolation, customer workspaces, external connector framework, durable background workflow orchestration, subscription billing, payment processing, customer support operations, production monitoring, backups and independent security review remain launch gates. Do not sell these as live capabilities.

## Cloudflare setup

- Pages project: `nodus-official`
- D1 database: `nodus-official`
- D1 binding: `LEADS_DB`
- Workers AI binding: `AI`
- Secret: `NODUS_ADMIN_TOKEN`

Apply schema migrations in order:
1. `schema/0001_initial.sql`
2. `schema/0003_agent_operations.sql`
3. `schema/0004_sales_management.sql`
4. `schema/0005_general_operations.sql`
5. `schema/0006_lead_business_type.sql`

The connected D1 database has these migrations applied and its lead, task, approval, dataset and agent-run tables were verified. Keep the schema files in Git as the reproducible source of truth. Never commit secrets.

## Public policies

The public site includes preliminary privacy and website terms pages. These are pre-release notices, not final customer contracts; reviewed customer terms, retention/deletion controls and support commitments remain launch requirements.

## Founder console

Open `/founder.html` and authenticate with the founder token. The console supports lead review, business memory, AI planning, data import and profiling, task management, approval review and an operations overview.

## API

- `GET /api/health` — configured bindings and capability boundaries.
- `POST /api/leads` — validated public enquiries.
- `GET /api/sales/leads`, `PATCH /api/sales/leads` — founder-only pipeline management.
- `GET /api/sales/summary` — pipeline totals and overdue follow-ups.
- `POST /api/agent` — read-only sales copilot.
- `POST /api/agent/sales` — structured sales management review; recommendations and drafts only.
- `GET/POST /api/agent/memory` — persistent business memory.
- `GET/POST /api/agent/plan` — structured planning and run history.
- `GET/POST/PATCH /api/agent/tasks` — internal task management.
- `GET/POST/PATCH /api/agent/actions` — propose and decide allowlisted internal actions.
- `GET /api/overview` — founder operations summary.
- `POST /api/data/import` — import a CSV-derived JSON dataset (maximum 250 rows and 50 columns per request).
- `GET /api/data/sources` and `GET /api/data/records?source_id=...` — inspect imported datasets.
- `POST /api/agent/analyse-data` — deterministic data profile with optional AI synthesis.

All founder endpoints require `Authorization: Bearer <NODUS_ADMIN_TOKEN>`.

## Deployment

The repository contains GitHub Actions syntax checks and a Cloudflare Pages deployment workflow. The deployed runtime is `_worker.js` advanced mode. The deployment workflow embeds the current public HTML, CSS and JavaScript into the Worker before deployment, so static pages do not depend on a separate asset binding. When `_worker.js` is present, Cloudflare ignores the `functions/` directory; those files remain modular reference handlers while `_worker.js` is the deployed router. The Pages project was initially created through Direct Upload after Cloudflare's Git integration returned an installation error. Automatic deployment from GitHub requires a Cloudflare API token with Pages Edit permission stored as the repository Actions secret `CLOUDFLARE_API_TOKEN`. Until that secret is present and the deployment workflow succeeds, Git commits do not automatically update the live site.

## Security and cost

Workers AI usage may incur account charges. Check current model availability and account limits. The founder token is an administrative credential: keep it private, rotate it if exposed, and do not paste it into public issues or source code. Before onboarding external customers, implement customer identity, tenant-scoped authorization, rate limiting, abuse controls, consent, retention, export/deletion, tested backups, alerting and a security review.

## Product direction

The initial product is deliberately platform-independent. CSV and founder-provided context are the first data inputs. Native integrations are optional adapters, prioritised only when customer evidence supports them. The system should expand across sales, customer operations, projects, finance and other business functions through a common context model, tool registry, approval policy and audit trail.
