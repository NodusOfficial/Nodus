# NODUS launch gates

A launch is complete only when a real customer can safely onboard, receive a useful result, understand limitations, pay through a working flow and obtain support.

## Gate 1 — Public presence
- [ ] Official organisation repository is the deployment source.
- [ ] Production domain and HTTPS verified.
- [ ] Mobile, accessibility and performance checks passed.
- [ ] Every CTA and form tested in production.
- [ ] Privacy notice and terms published.

## Gate 2 — Founder operations preview
- [x] D1 database and founder-only access configured.
- [x] Public enquiry intake and founder sales pipeline implemented.
- [x] Persistent business memory and AI planning endpoints implemented.
- [x] Generic CSV-derived dataset import and deterministic profiling implemented.
- [x] Internal task management and founder-approved task actions implemented.
- [ ] Full end-to-end browser tests against the deployed current commit.
- [ ] Rate limiting, spam controls, consent, retention and deletion process tested.

## Gate 3 — Customer-ready product
- [ ] Customer identity, organisation membership, tenant isolation and role-based permissions.
- [ ] Customer workspace and onboarding.
- [ ] Larger file uploads, import mapping, background processing and provenance.
- [ ] Durable workflow runtime with retries, idempotency, approvals and verification.
- [ ] External tool registry with scoped credentials and revocation.
- [ ] Support, incident response, backups and recovery tests.
- [ ] Independent security review.

## Gate 4 — Payment
- [ ] Legal entity, tax and payment-provider eligibility confirmed.
- [ ] Live payment credentials configured securely.
- [ ] Webhook signature and replay protection tested.
- [ ] Subscription state and entitlements enforced server-side.
- [ ] Cancellation, refunds and failed payments handled.
- [ ] Test purchase and reconciliation completed.

## Gate 5 — Commercial proof
- [ ] First paid pilot delivered.
- [ ] Customer outcome reviewed with evidence.
- [ ] Renewal decision recorded.
- [ ] Three paid pilots before broadening the first validated customer profile.

## Current deployment constraints
- The official Cloudflare Pages project was created through Direct Upload after Git integration returned an installation error.
- GitHub Actions syntax checks pass. Automatic deployment requires the repository secret `CLOUDFLARE_API_TOKEN` with Pages Edit permission.
- The live site must be redeployed from the current official repository commit before the new founder-console features can be considered live.
- Customer authentication, tenant isolation, external integrations, durable external execution, billing and customer support are not production-ready.

Do not mark a gate complete without production evidence. Shopify and any other vendor connector are optional integrations, not launch gates.
