# NODUS launch gates

**Status date:** 10 December 2026  
**Production target:** Cloudflare Pages, Workers, D1 and Workers AI  
**Public origin:** https://nodus-official.pages.dev

A launch is complete only when a real customer can safely onboard, receive the promised service, understand its limitations, pay through a verified flow and obtain support. Repository code, a green CI run and a successful deployment are separate forms of evidence.

## Gate 1 — Public presence

- [x] Cloudflare Pages production project connected to NodusOfficial/Nodus, branch main.
- [x] Pages build command configured as npm run build; output directory is the repository root.
- [x] Public product page, agent explanation, architecture, trust, privacy, terms and browser-local assessment are present.
- [x] Redesigned homepage, responsive animated design system, inbound pilot enquiry page and first SEO field guide deployed on 10 December 2026.
- [x] Public lead form routes enquiries to the founder pipeline API.
- [x] Homepage and assessment pilot CTAs route to the working inbound enquiry form.\n- [x] Public pricing page routes Starter/Growth/Scale requests to a private payment-instructions enquiry; no checkout, payment credential or transaction-reference collection is exposed on the website.\n- [x] Public desktop beta promotion removed from the homepage; the existing entitled customer workspace remains available to provisioned customers.
- [x] robots.txt, sitemap.xml and llms.txt are included in the Pages Worker build.
- [ ] Confirm public lead and payment-instruction request submissions are persisted in production and visible to the authorised operator.
- [ ] Complete mobile, keyboard-accessibility and performance acceptance.
- [ ] Review privacy notice, terms and customer agreement for the actual contracting entity.
- [ ] Configure a custom domain when the authorised operator approves the purchase; the Pages hostname remains usable for initial validation.

## Gate 2 — Founder operations

- [x] D1 founder pipeline, business memory, lead intake and task-management foundation.
- [x] Deterministic 12-stage engine, permission evaluation, approval records and execution audit tables.
- [x] CSV import, deterministic profiling and AI-assisted sales review.
- [x] Public assessment uses aggregate counts locally in the browser; it does not request customer records.
- [ ] Confirm rate-limit behaviour, abuse controls, consent and retention in production.
- [ ] Confirm founder console access and enquiry handling with the authorised operator.

## Gate 3 — Customer product and agent

- [x] Invitation-only customer identity, password recovery, workspace lifecycle, export and deletion endpoints.
- [x] Customer workspace and tenant-scoped sales APIs.
- [x] Entitlement checks on customer authentication and workspace access.
- [x] Scheduled sales Worker deployed as nodus-sales-agent, version 13, with D1 and Workers AI bindings.
- [x] Cloudflare Cron Trigger remains configured at */15 * * * *.
- [x] Current Worker source from the verified main branch deployed on 9 December 2026.
- [ ] Production currently contains zero customer accounts, workspaces, entitlements, customer sales leads, customer sales tasks and customer agent runs; customer delivery is therefore not yet demonstrated.
- [ ] Run adversarial two-tenant isolation tests and independent security review.
- [ ] Verify scheduled Worker invocations and persisted run reports against an entitled test workspace.
- [ ] Implement durable job leases, bounded retries and dead-letter handling before expanding autonomous execution.
- [ ] Implement and verify external CRM, email, calendar or messaging connectors only when a customer workflow requires them.
- [ ] Verify invitation delivery, support ownership, backups, recovery and incident response.

**Current agent boundary:** the scheduled agent analyses entitled customer workspaces, creates internal follow-up tasks and records run reports. AI interpretation is advisory. It does not send external communications, write to third-party CRMs, close deals or guarantee revenue.

## Gate 4 — Billing and payment

- [x] Server-side PayPal adapter, OAuth, fixed-price order/capture, subscription creation, webhook verification, deduplication, refunds and cancellation logic exist in the repository.
- [x] Production Pages billing endpoint confirms PayPal is configured in sandbox mode.
- [x] D1 migration 0015 applied; manual payment submissions and time-limited entitlement records are present. Founder-only intake is disabled unless `NODUS_ADMIN_TOKEN` is configured.
- [x] Founder-only payment review requires explicit operator verification before access is granted; regression coverage verifies entitlement creation order.
- [x] Manual payment intake does not require the PayPal.Me URL to be stored in NODUS. The authorised operator shares the link directly with each approved customer; the public site stores no payment destination.
- [x] Public website does not accept payment or transaction references; payment instructions are shared privately after a scoped request.\n- [ ] End-to-end private payment instruction, independent receiving-account verification and invitation must be tested by the authorised operator.
- [ ] Automated one-time checkout and recurring PayPal subscriptions remain unavailable; the manual path requires a new payment every 30 days.
- [ ] Complete sandbox order, capture, subscription activation, webhook, cancellation, refund and D1 reconciliation tests.
- [ ] Verify the authorised recipient account's legal identity, business status and regional eligibility.
- [ ] Configure production credentials and webhook only after sandbox acceptance and adult account-operator approval.
- [ ] Verify trial duration and entitlement start/end logic before advertising a one-day trial.
- [ ] Verify billing failure, renewal, suspension and cancellation states against provider records.

The PayPal.Me destination is intentionally not stored in NODUS or exposed by the public site. The authorised operator shares it directly with approved customers and independently verifies each completed transaction before access is granted.

## Gate 5 — Commercial proof

- [ ] First qualified business buyer identified and problem validated.
- [ ] First paid pilot accepted under clear service terms.
- [ ] First pilot delivered with evidence-linked outputs.
- [ ] Customer outcome and delivery cost measured.
- [ ] Renewal decision recorded.
- [ ] Repeatable acquisition, service capacity and gross margin established.

## Inbound acquisition strategy

The operating plan is documented in [INBOUND-REVENUE-ENGINE.md](INBOUND-REVENUE-ENGINE.md). The first funnel is search and shared resources → free aggregate assessment → scoped pilot enquiry → human-reviewed paid pilot → verified delivery → renewal. This is an acquisition system, not proof of demand or revenue. No cold outreach is assumed.

## Production evidence snapshot

Verified on 10 December 2026, with historical D1 counts below retained from the 9 December snapshot:

- Latest successful production Pages deployment before this documentation refresh: main commit 45db9a53f7000b5e19e9e60ab041eb7e263af2cf, deployment ff5f3d25-0be2-4ea1-b793-76563558735d (completed 2026-12-09 13:28:11Z). Canonical origin: https://nodus-official.pages.dev.
- The redesigned homepage, contact form, assessment and pipeline-hygiene guide are live on the canonical Pages origin. The 10 December GitHub Actions checks passed and the corresponding Pages deployment completed successfully.
- /api/health reports controlled-preview. `livePaymentVerified` and `productionDeploymentVerified` remain false; external integrations and autonomous external execution remain gated.
- /api/billing/config reports `environment=sandbox`, `subscription_available=false`, `one_time_available=false`, and the Starter/Growth/Scale automated checkout tiers are unavailable. Manual payment intake is operator-verified and does not provide automatic renewal.
- /api/billing/config must report manual intake available when migration 0015 is present; the payment destination remains operator-held and is not returned by the API. Automated one-time checkout and recurring subscription checkout remain unavailable.
- D1 migrations 0001 and 0003–0013, plus manual-payment migration 0015, are recorded as applied.
- Production counts: inbound leads 0; customer accounts 0; customer workspaces 0; entitlements 0; manual payment submissions 0; subscriptions 0; customer sales leads 0; customer sales tasks 0; customer sales agent runs 0; engine agent runs 0.
- The separate scheduled Worker is at version 13 (version ID f71e8482-3db5-472e-bcf8-38d0511989a4; deployed 2026-12-09 13:22:47Z). Its 15-minute Cron schedule and D1/Workers AI bindings were re-verified after deployment.
- GitHub source checks passed on main commit 45db9a53f7000b5e19e9e60ab041eb7e263af2cf. The scheduled Worker GitHub Actions deployment workflow lacks the CLOUDFLARE_API_TOKEN repository secret; version 13 was deployed directly through the authenticated Cloudflare integration. Future Worker source changes require a direct Cloudflare deployment or an authorised deployment credential.
- The repository contains only SVG logo assets (assets/nodus-mark.svg and nodus-mark.svg); the exact official PNG has not yet been supplied as a build asset. The existing mark has not been redrawn or substituted.
- The native desktop build pipeline is present, but no tagged desktop release artifacts have been published; the download page states this boundary.

Recheck live endpoints, the latest Pages deployment and Worker version after every release. This snapshot is evidence at the stated time, not a permanent status assertion.

## Release rule

Do not label NODUS fully launched, paid or autonomous until the corresponding gates have passed. The initial commercial offer may be a founder-operated Sales Operations Pilot, provided the customer receives the stated deliverables and all software-generated versus human-assisted work is disclosed.


## 10 December verification update

- GitHub Actions NODUS checks: run 560, commit `f8a49a7e5f65397f86eb8b7c3645d6c9c97134ea`, all jobs successful after adding the read-after-write verification tests.
- Scheduled Worker: `nodus-sales-agent` deployed as version 14 on 10 December 2026. The D1 and Workers AI bindings remain present and the 15-minute Cron schedule remains configured.
- Every scheduled customer run now reads its proposed task rows back from D1 and compares the persisted fields with the deterministic proposal set. Any mismatch is recorded as a failed run rather than a completed run.
- Live D1 count check at the time of this update: customer accounts 0; workspaces 0; active entitlements 0; customer sales leads 0; tasks 0; customer agent runs 0; manual payment submissions 0; subscriptions 0. No real customer delivery or renewal has yet been demonstrated.
- Live `/api/billing/config`: sandbox environment; manual operator-verified payment intake available; one-time PayPal checkout unavailable; recurring subscription checkout unavailable. The public offer must not be described as an automatic recurring subscription until the live provider plans, credentials, webhook and end-to-end renewal lifecycle pass acceptance.
- The exact uploaded NODUS logo remains a separate binary asset-integration task. The repository's current SVG is not the uploaded WebP and must not be described as the official supplied artwork.

## 10 December 2026 — live re-verification after the latest build

This section supersedes older snapshots above where timestamps or deployment IDs differ.

- Latest Cloudflare Pages production deployment: `4ae711f4-1e68-440b-b313-1d33500b6792`, commit `80089299c2966a3ba5dd46b208eb0916a20cd7d4`, completed successfully at 12:49:37 UTC. Canonical site: https://nodus-official.pages.dev.
- The Pages project remains connected to `NodusOfficial/Nodus`, production branch `main`, build command `npm run build`, with D1 `LEADS_DB` and Workers AI `AI` bindings.
- The public `/api/health` endpoint returns `controlled-preview`. It reports customer auth/workspace, business memory, sales agent, billing and supervised internal execution capabilities; it also explicitly reports `livePaymentVerified=false`, `productionDeploymentVerified=false`, `commerceIntegrations=false`, `autonomousExecution=false` and `externalActions=false`.
- The public `/api/billing/config` endpoint reports sandbox mode, operator-verified manual intake available, one-time checkout unavailable and recurring subscriptions unavailable. Starter USD 299, Growth USD 399 and Scale USD 499 are configured as labels/prices but are not purchasable recurring plans in the live environment.
- Read-only production D1 inspection returned 35 application tables plus SQLite/Cloudflare internal tables; 13 application migrations are recorded: 0001, 0003–0013 and 0015. The reserved 0014 schema remains unapplied.
- Live D1 counts at this check: customer accounts 0; workspaces 0; entitlements 0; customer sales leads 0; customer sales tasks 0; customer agent runs 0; manual payment submissions 0; billing subscriptions 0. No real customer delivery, payment or renewal has been demonstrated.
- The separate `nodus-sales-agent` Worker is deployed with D1 and Workers AI bindings and a `*/15 * * * *` Cron Trigger. This verifies configuration, not successful customer processing; there are no entitled customer workspaces to process.
- GitHub Actions run 580 completed successfully on commit `f7b02a68ab2f407e3791ae5772d631584c6a1617`: syntax/interface checks passed, all 97 unit tests passed, and the production Worker build passed. The final two commits after that run changed only the SVG mark and wordmark; Cloudflare Pages deployed the latest SVG commit successfully. No separate CI run is recorded for those final asset-only commits.
- The homepage's old console-specific tests were stale after the new editorial homepage replaced that UI. They were updated to assert the actual current homepage, disclosure boundaries, shared assets and supplied six-node logo geometry. This removed three false failures without weakening product-behaviour tests.
- The six-node SVG mark and wordmark have been redrawn to match the supplied reference geometry and deployed. This is a vector redraw from the reference, not the original uploaded WebP file embedded byte-for-byte.

**Current release decision:** NODUS has a live Cloudflare-hosted product preview and a passing source build/test run. It is not yet a fully launched recurring-revenue SaaS product. Keep the commercial offer explicitly scoped to an operator-delivered pilot until payment, security, customer-isolation, support, legal and real-customer acceptance gates pass. An eligible adult authorised to operate the receiving payment account and customer contracts must control those arrangements; do not bypass age, identity or provider eligibility checks.
