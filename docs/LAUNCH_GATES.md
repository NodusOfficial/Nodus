# NODUS launch gates

A launch is complete only when a real customer can safely onboard, receive a useful result, understand limitations, pay through a working flow and obtain support.

## Gate 1 — Public presence
- [ ] Official organisation repository is the deployment source.
- [ ] Production domain and HTTPS verified.
- [ ] Mobile, accessibility and performance checks passed.
- [ ] Every CTA and form tested in production.
- [ ] Privacy notice and terms published.

## Gate 2 — Lead intake
- [ ] D1 binding name matches server code.
- [ ] Schema applied to production database.
- [ ] Rate limiting and spam controls active.
- [ ] Leads visible only to authorised operators.
- [ ] Retention and deletion process tested.
- [ ] Real enquiry received and answered.

## Gate 3 — Paid pilot workflow
- [ ] Secure workspace and authentication.
- [ ] Tenant isolation tests.
- [ ] CSV import, mapping, validation and preview.
- [ ] Deterministic diagnostics and evidence.
- [ ] Weekly brief and prioritised actions.
- [ ] Approval and audit trail.
- [ ] Human support and incident process.

## Gate 4 — Payment
- [ ] Live payment credentials configured.
- [ ] Webhook signature and replay protection tested.
- [ ] Subscription state and entitlements enforced server-side.
- [ ] Cancellation, refunds and failed payments handled.
- [ ] Test purchase and reconciliation completed.

## Gate 5 — Commercial proof
- [ ] First paid pilot delivered.
- [ ] Customer outcome reviewed with evidence.
- [ ] Renewal decision recorded.
- [ ] Three paid pilots before broadening the initial customer profile.

## Current blockers
- Cloudflare Pages project nodus-hq is still connected to the personal DT-09/Nodus repository.
- Cloudflare Pages Git integration returned an internal installation error when connecting NodusOfficial/Nodus.
- Official repo lead API expects D1 binding LEADS_DB; existing Pages project has NODUS_DB. Reconcile before enabling form submissions.
- Authentication, tenant workspace, agent runtime, model routing, billing and customer integrations are not production-ready.

Do not mark a gate complete without production evidence.
