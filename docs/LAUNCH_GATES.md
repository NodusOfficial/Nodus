# NODUS launch gates

**Status date:** 9 December 2026  
**Production target:** Cloudflare Pages, Workers, D1 and Workers AI  
**Public origin:** https://nodus-official.pages.dev

A launch is complete only when a real customer can safely onboard, receive the promised service, understand its limitations, pay through a verified flow and obtain support. Repository code, a green CI run and a successful deployment are separate forms of evidence.

## Gate 1 — Public presence

- [x] Cloudflare Pages production project connected to NodusOfficial/Nodus, branch main.
- [x] Pages build command configured as npm run build; output directory is the repository root.
- [x] Public product page, agent explanation, architecture, trust, privacy, terms and browser-local assessment are present.
- [x] Public lead form routes enquiries to the founder pipeline API.
- [x] robots.txt, sitemap.xml and llms.txt are included in the Pages Worker build.
- [ ] Confirm public lead form submission and founder pipeline receipt in production.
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
- [x] Scheduled sales Worker deployed as nodus-sales-agent, version 7, with D1 and Workers AI bindings.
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
- [ ] End-to-end manual payment submission, independent receiving-account verification and invitation must be tested by the authorised operator.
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

## Production evidence snapshot

Verified on 9 December 2026:

- Latest Pages deployment observed before this documentation update: commit a9e579972e9e09e1dd1967ca43873c03b761ab21, deployment 0c768988-79a2-4376-8dad-84217f988183.
- /api/health reports controlled-preview. Billing, live payment acceptance, external integrations and autonomous external execution remain gated.
- /api/billing/config must report manual intake available when migration 0015 is present; the payment destination remains operator-held and is not returned by the API. Automated one-time checkout and recurring subscription checkout remain unavailable.
- D1 migrations 0001 and 0003–0013, plus manual-payment migration 0015, are recorded as applied.
- Production counts: customer accounts 0; customer workspaces 0; entitlements 0; subscriptions 0; customer sales leads 0; customer sales tasks 0; customer agent runs 0.
- The separate scheduled Worker was updated to version 7 on 9 December. Its 15-minute Cron schedule and D1/AI bindings were re-verified.
- GitHub source checks passed on the pre-release main commit. The scheduled Worker GitHub Actions deployment workflow lacks the CLOUDFLARE_API_TOKEN repository secret; the Worker was deployed directly through the authenticated Cloudflare integration.

Recheck live endpoints, the latest Pages deployment and Worker version after every release. This snapshot is evidence at the stated time, not a permanent status assertion.

## Release rule

Do not label NODUS fully launched, paid or autonomous until the corresponding gates have passed. The initial commercial offer may be a founder-operated Sales Operations Pilot, provided the customer receives the stated deliverables and all software-generated versus human-assisted work is disclosed.
