# NODUS launch and operations runbook

The active commercial model is direct engagement. NODUS does not process payments, publish fixed tiers, provide online checkout or run automated subscriptions.

## Automated repository and production monitoring

- `.github/workflows/checks.yml` runs syntax checks, unit tests and the Worker build on pushes, pull requests and daily schedule.
- `.github/workflows/production-monitor.yml` checks the public homepage, system overview, paid pilot, assessment, contact, trust and architecture routes every six hours. It also verifies the live health endpoint reports the core preview and client activation configuration while billing and external actions remain disabled.
- A green monitor is not a customer acceptance test, a revenue result or a security certification.

## Cloudflare Pages

- Repository: `NodusOfficial/Nodus`
- Production branch: `main`
- Build command: `npm run build`
- Output directory: `.`
- Advanced-mode Worker: `_worker.js`

The build embeds static pages into the Worker. Deploy the built Worker, not only the HTML files.

## Runtime bindings and secrets

| Name | Type | Purpose |
|---|---|---|
| `LEADS_DB` | D1 binding | Founder pipeline, customer accounts, workspaces, entitlements, sales records and audit data |
| `AI` | Workers AI binding | Optional advisory analysis; deterministic scoring remains authoritative |
| `NODUS_ADMIN_TOKEN` | Secret | Founder operations and rate-limit keying |
| `NODUS_ACCESS_CODE` | Secret | Shared client activation code; never expose it in source or client-side code |

Set `NODUS_ACCESS_CODE` in the Cloudflare Pages production environment before enabling customer activation. The source repository deliberately does not contain the value.

The shared code is a bearer credential. The operator must independently confirm payment before sharing it, limit distribution and rotate it if exposed. A code entry is not proof of payment. The operator can suspend customer access through the customer operations console.

## Customer activation

1. The client contacts NODUS and agrees scope and payment directly with the operator.
2. The operator independently verifies payment outside the NODUS application.
3. The operator shares the access code privately.
4. The client opens `/customer.html`, enters the code and business identity, and creates a password of at least 12 characters.
5. The server validates the code, rate-limits attempts, creates an entitlement and isolated workspace, and returns a session.
6. The client signs in with the same email and password on later visits.

The code is validated only on the server. Do not add it to HTML, JavaScript, a query string, a public form default or a committed configuration file.

## Database compatibility

Historical billing migrations remain in the migration history for schema compatibility. They do not enable a payment processor. Do not drop or rewrite production tables as part of this access-model change. New environments should apply active migrations in order using `wrangler.migrations.toml`, after a database backup.

## Sales agent boundary and self-verification

The customer agent uses tenant-scoped records and deterministic evidence scoring. AI interpretation is advisory. A run must preserve its inputs, evidence references, proposed actions, permission decision and persisted result. The runtime reads back internal task writes and compares them with the intended proposal. Mismatches must be recorded as failed or partial runs.

The current autonomous boundary is internal analysis and internal follow-up task creation. Customer messages, external CRM writes, pricing changes, discounts and commercial commitments are not autonomously executed. Do not describe a proposed follow-up as sent or a pipeline improvement as achieved without external evidence.

## Release checks

```sh
npm ci
npm run check
npm test
npm run build
```

Then verify:
- `/api/health` reports configured customer auth, workspace and sales-agent capabilities.
- `/api/customer/redeem-code` rejects requests when the secret is missing or incorrect.
- A valid test code creates one workspace and an active entitlement.
- The account cannot read or write another workspace's records.
- The scheduled `nodus-sales-agent` Worker has D1 and AI bindings and a working Cron Trigger.
- Persisted agent runs show read-after-write verification and honest failure states.

A green CI run is not proof of a successful production customer delivery. Record deployment, tenant-isolation, scheduled-run and support acceptance separately.
