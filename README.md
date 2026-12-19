# NODUS UNO

NODUS is being built as a business operating intelligence system. The product goal is to turn incomplete business evidence into a maintained view of reality, coordinated work and verifiable outcomes.

**Current engineering status:** the public guest workbench is a functioning, bounded operating slice. It is not yet a complete independent business operating system. Do not describe the current release as having persistent organisation-wide memory, continuous monitoring, business-system integrations or external execution.

## What works now

The public entry is `/`; the primary workbench is `/use` (`/work` is a compatibility alias). A guest does not need an account to start a bounded task.

The current guest loop is:

1. Accept a business objective, context and optional named source excerpts.
2. Attempt model-assisted interpretation. The model output remains advisory; when the provider is unavailable, NODUS records that state and runs deterministic checks only.
3. When inference is available, extract candidate fields only when each field has an exact quotation in supplied source text. If inference is unavailable, skip model extraction and specialist inference rather than pretending they ran.
4. Run central business analysis over the extracted candidate records.
5. Dispatch bounded specialist workstreams only when the source records justify them.
6. Validate specialist output against the available source references.
7. Persist a versioned guest operational asset with evidence, candidate commitments, risk signals, specialist work products, proposed operations and history.
8. Let the user approve or reject proposed internal work. Approval creates a persisted internal task; it does not send a message or modify an external system.
9. Let the user mark a task complete. The record preserves that this is user-reported, not independently verified.
10. Let the user add evidence, correct context, create a new version or permanently delete the guest asset and revoke its session.

Guest sessions are isolated, bearer tokens are stored as hashes, and sessions expire after two hours. Guest assets can be deleted earlier by their owner.

## What is not claimed

- No persistent organisation-wide business memory in the public guest workbench.
- No continuous business monitoring in the public guest workbench.
- No connected CRM, finance, email or calendar systems in the public guest workbench.
- No external messages, third-party writes or financial actions.
- No independently verified business outcomes from user-reported completion.
- No NODUS-trained foundation model. Model inference is provided by Cloudflare Workers AI and depends on provider quota.
- At the last live preview run, Workers AI returned error 4006 because the daily free allocation was exhausted. That run used deterministic fallback only; no model-driven extraction or specialist inference was completed. Do not describe model inference as currently available until a successful live inference is observed.
- No public self-serve checkout or automated recurring billing. Commercial access and any manual payment instructions are arranged directly.

The synthetic operating-cycle and specialist demo endpoints are disabled unless explicitly enabled for isolated tests. They are not presented as live customer activity.

## Public routes

- `/` — product front door.
- `/use` — guest intelligence workbench.
- `/product` — product model.
- `/intelligence-system` — intelligence architecture and model boundary.
- `/product-assets` — operational asset model.
- `/operating-model` — approval and task lifecycle.
- `/solutions` — currently supported business work.
- `/trust` — evidence, privacy and execution boundaries.
- `/docs` — current workbench guide.
- `/pricing` — manual commercial access policy.
- `/company` — purpose and engineering standard.

Authenticated workspace routes remain separate: `/workspace`, `/feed`, `/opportunities`, `/risks`, `/clients`, `/projects`, `/tasks`, `/memory`, `/assets`, `/operations` and `/intelligence`.

## Runtime architecture

- **Cloudflare Pages advanced-mode Worker:** `_worker.js` serves the public site and API.
- **Cloudflare D1:** `LEADS_DB` stores guest sessions, versioned guest assets and approval-gated internal tasks.
- **Workers AI:** the `AI` binding provides bounded interpretation and specialist inference.
- **Guest asset service:** `engine/guest-renewal.js` handles two-hour sessions, evidence persistence, correction history, task approval/rejection/completion and guest deletion.
- **Guest coordinator:** `engine/guest-coordinator.js` runs evidence extraction, central business review, qualitative risk assessment, specialist dispatch and output evaluation.
- **Central business analysis:** `engine/customer-sales.js` and `engine/central-intelligence.js` provide deterministic analysis over extracted candidate records.
- **Specialist supervisor:** `engine/agent-supervisor.js` coordinates bounded specialist workstreams and validates their source references.
- **Scheduled sales agent:** `workers/sales-agent.js` is a separate Cloudflare Worker with a 15-minute Cron Trigger. It reviews active entitled workspaces and creates idempotent internal tasks. The production D1 inspection found no recorded agent runs or open tasks at the time of this implementation; the deployed schedule must not be mistaken for demonstrated customer operations.
- **Existing customer workspace:** `/customer-sales.html` and `workspace.html` remain separate authenticated surfaces. They are not yet unified with the public guest workbench.

## Deployment isolation

- Cloudflare Pages project: `nodus-official`; `main` is the production branch.
- Production D1: `nodus-official`.
- Preview D1: `nodus-preview`.
- Preview D1 and Workers AI bindings are pinned explicitly in both the Pages preview configuration and `wrangler.toml` `env.preview`. Preview must never inherit production D1.
- Migration `0024_guest_asset_evidence.sql` is present in production and preview.
- Migration `0025_guest_asset_tasks.sql` is applied to preview for this branch. It has **not** been applied to production. Apply it only after the pull request is accepted and the production deployment is intentionally promoted.

## Verification

- `npm run build` — embeds the current static assets into the Cloudflare Worker and checks syntax.
- `node scripts/check-react-worker.mjs` — verifies route mapping, workbench wiring and required public assets.
- `node --test` — unit and integration suite.
- `.github/workflows/preview-acceptance.yml` — waits for the matching Cloudflare preview commit, then exercises homepage, workbench, guest asset create/read/correct, internal task approval/completion and deletion against preview D1.
- `.github/workflows/production-monitor.yml` — checks production routes and health without invoking synthetic demo activity.

## Release gate

Do not merge or promote until:

1. CI passes on the exact head commit.
2. The live preview acceptance workflow passes against the matching Cloudflare deployment.
3. The product routes and mobile workbench are reviewed in a real browser.
4. Production migration `0025` is applied deliberately after backup and schema verification.
5. The authenticated workspace, scheduled agent, business memory and operational asset lifecycle are tested together before claiming continuous autonomous operation.
