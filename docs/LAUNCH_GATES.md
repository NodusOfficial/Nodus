# NODUS launch gates

A launch is complete only when a real customer can safely onboard, receive a useful result, understand limitations, pay through a working flow and obtain support.

## Gate 1 — Public presence
- [x] Production Pages deployment created from the verified `main` commit (`3cd5316175ef1b355efe8776995835e5f060ffa9`); automatic Git integration remains unavailable.
- [ ] Production domain and HTTPS verified.
- [ ] Mobile, accessibility and performance checks passed.
- [ ] Every CTA and form tested in production.
- [ ] Privacy notice and terms reviewed for the operating entity and published.

## Gate 2 — Founder operations preview
- [x] D1 schema and founder-token access foundation.
- [x] Public enquiry intake and founder sales pipeline.
- [x] Persistent founder business memory and AI planning/sales-review endpoints.
- [x] CSV-derived dataset import and deterministic profiling.
- [x] Internal task management and approval queue.
- [x] Deterministic 12-stage engine connected to the Pages Worker.
- [x] L1/L2/L3 permission evaluation, fail-closed kill switch, typed memory and verified task execution.
- [x] Engine decision and execution audit tables.
- [x] Node 22 syntax checks, unit tests and Worker build pass in GitHub Actions.
- [x] Verify migrations 0001 and 0003–0013 are applied to the intended remote D1 database; active migration ledger recorded.
- [x] Production deployment and public page assets smoke-checked against the current commit.
- [ ] Rate limiting, abuse controls, consent, retention and deletion process tested.

## Gate 3 — Customer-ready product
- [x] Invitation-only customer identity, password recovery, workspace lifecycle, export and deletion endpoints implemented.
- [x] Customer workspace and onboarding connected to tenant-scoped APIs.
- [x] Billing entitlements are checked by customer authentication and workspace session authorisation.
- [x] Scheduled sales analysis and idempotent internal follow-up task implementation with a 15-minute Cron configuration.
- [x] Deploy the separate scheduled Worker and verify its intended D1 database binding, Workers AI binding and 15-minute Cron trigger.
- [ ] Verify successful Cron invocations and persisted customer run reports. The production customer account, workspace and entitlement tables currently contain zero customer records, so customer delivery is not yet demonstrated.
- [ ] Adversarial two-tenant isolation acceptance tests and independent security review.
- [ ] Durable job leases, bounded retries, dead-letter handling and scheduler recovery.
- [ ] External tool registry with encrypted scoped credentials and revocation.
- [ ] Email/WhatsApp/CRM connectors, consent/suppression handling, approval records and provider-side delivery verification.
- [ ] Support, incident response, backups and recovery tests.

## Gate 4 — PayPal payment infrastructure
- [x] Server-side PayPal OAuth and API adapter.
- [x] Server-priced one-time order creation and server-side capture.
- [x] Amount, currency, internal order reference and payer-email checks before capture entitlement.
- [x] PayPal webhook signature verification through PayPal's verification API.
- [x] Webhook event deduplication and D1 order/subscription/entitlement ledgers.
- [x] Recurring subscription creation and lifecycle event handling.
- [x] Founder-token protected refund and subscription-cancellation endpoints.
- [ ] Confirm the receiving PayPal account's adult account holder, legal identity, commercial classification and regional eligibility.
- [x] Implement PayPal.Me payment links, pending transaction submissions, founder-only verification and 30-day manual entitlements in code.
- [ ] Configure the authorised commercial PayPal.Me base URL in NODUS_PAYPAL_ME_URL.
- [ ] Apply migration 0015 and verify the live Pages Worker exposes all three fixed-price links.
- [ ] Test an international commercial payment, transaction-reference verification, duplicate rejection, entitlement expiry and renewal.
- [ ] For a later automated subscription phase, set PAYPAL_PLAN_STARTER_ID, PAYPAL_PLAN_GROWTH_ID and PAYPAL_PLAN_SCALE_ID.
- [ ] For a later automated subscription phase, configure sandbox credentials, webhook ID and event subscriptions.
- [ ] For a later automated subscription phase, complete real sandbox order, capture, webhook, refund, subscription and cancellation tests.
- [ ] Reconcile provider transactions against D1 records.
- [ ] Configure production credentials only after sandbox acceptance.
- [ ] Enforce paid entitlements through customer authentication before taking live customer payments.

## Gate 5 — Commercial proof
- [ ] Validate a specific buyer problem with evidence of existing spend or willingness to pay.
- [ ] First paid pilot delivered.
- [ ] Customer outcome reviewed with evidence.
- [ ] Renewal decision recorded.
- [ ] Repeatable acquisition and delivery economics established before broad expansion.

## Current deployment constraints
- _worker.js is the Pages advanced-mode runtime; it imports the engine and PayPal modules from engine/.
- GitHub Actions runs syntax/interface checks, unit tests and the production Worker build. Check the latest run before release.
- GitHub source checks and unit tests pass. The automated Pages workflow currently cannot deploy because the repository Actions secret `CLOUDFLARE_API_TOKEN` is absent. The current production release was deployed through the authenticated Pages Direct Upload API.
- Active D1 migrations 0001 and 0003–0013 were previously applied. Migration 0015 is new and must be backed up, applied and verified before enabling PayPal.Me intake. Pages production has D1 and AI bindings plus the founder admin secret.
- Apply customer migrations 0010–0013 and the new 0015 only after a production backup. Migration 0014 is an unused future schema and must not be applied until its API layer is shipped.
- Customer identity and workspace APIs are implemented. The customer sales scheduler has a separate deployment configuration, but deployment and successful Cron execution still require verification. Tenant-isolation adversarial testing, external communications/connectors, production security review and commercial acceptance remain incomplete.

Do not mark a gate complete without production evidence. Shopify and any other vendor connector are optional integrations, not launch gates.
