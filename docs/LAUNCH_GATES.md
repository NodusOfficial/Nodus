# NODUS launch gates

A launch is complete only when a real customer can safely onboard, receive a useful result, understand limitations, pay through a working flow and obtain support.

## Gate 1 — Public presence
- [ ] Official organisation repository is the deployment source.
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
- [ ] Apply migrations 0007 and 0008 to the intended remote D1 database.
- [ ] End-to-end browser tests against the deployed current commit.
- [ ] Rate limiting, abuse controls, consent, retention and deletion process tested.

## Gate 3 — Customer-ready product
- [ ] Customer identity, password recovery, organisation membership, tenant isolation and role-based permissions.
- [ ] Customer workspace and onboarding connected to real tenant-scoped APIs.
- [ ] Billing entitlements enforced by customer authentication and tenant authorisation.
- [ ] Larger file uploads, import mapping, background processing and provenance.
- [ ] Durable workflow runtime with retries, recovery and scheduled work.
- [ ] External tool registry with scoped credentials and revocation.
- [ ] Support, incident response, backups and recovery tests.
- [ ] Independent security review.

## Gate 4 — PayPal payment infrastructure
- [x] Server-side PayPal OAuth and API adapter.
- [x] Server-priced one-time order creation and server-side capture.
- [x] Amount, currency, internal order reference and payer-email checks before capture entitlement.
- [x] PayPal webhook signature verification through PayPal's verification API.
- [x] Webhook event deduplication and D1 order/subscription/entitlement ledgers.
- [x] Recurring subscription creation and lifecycle event handling.
- [x] Founder-token protected refund and subscription-cancellation endpoints.
- [ ] Confirm the receiving PayPal account's legal identity, business and regional eligibility.
- [ ] Create the recurring billing plan in PayPal and set PAYPAL_PLAN_ID.
- [ ] Configure sandbox credentials, fixed price, webhook ID and event subscriptions.
- [ ] Complete a real sandbox order, capture, webhook, refund, subscription and cancellation test.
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
- GitHub Actions runs syntax/interface checks, unit tests and the production Worker build. The latest checks run passed.
- The Cloudflare deployment workflow is manual-only. No deployment was initiated by the latest repository changes.
- Apply migrations 0007 and 0008 to the target D1 database and configure the Worker bindings/secrets before testing the new endpoints.
- The current founder preview remains a single founder-owned data scope. Customer identity, tenant isolation, customer-facing access, support and production privacy controls are not complete.

Do not mark a gate complete without production evidence. Shopify and any other vendor connector are optional integrations, not launch gates.
