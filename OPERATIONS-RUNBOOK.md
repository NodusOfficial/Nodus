# NODUS launch and operations runbook

The active payment model is PayPal.Me with manual transaction verification. `/billing.html` publishes the 30-day plans and collects transaction references. PayPal API checkout and automated subscriptions remain disabled.

## Automated repository and production monitoring

- `.github/workflows/checks.yml` runs syntax checks, unit tests and the Worker build on pushes, pull requests and daily schedule.
- `.github/workflows/production-monitor.yml` checks the public homepage, pricing, customer workspace and supporting product routes every six hours. It also verifies the configured preview and customer activation capabilities.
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
| `NODUS_ACCESS_CODE` | Secret | Private activation code; never expose it in source or client-side code |\n| `NODUS_PAYPAL_ME_URL` | Variable | PayPal.Me payment URL displayed on the pricing page |

Set `NODUS_ACCESS_CODE` in the Cloudflare Pages production environment before enabling customer activation. The source repository deliberately does not contain the value.

The shared code is a bearer credential, not proof of payment. First verify the submitted PayPal transaction in the founder payment queue; then share the code only with the matching payer email. The activation API also requires an active verified entitlement. Rotate the code if exposed. The operator can suspend customer access through the customer operations console.

## Customer activation

1. The customer selects a 30-day plan at `/billing.html` and pays the exact amount through the configured PayPal.Me link.
2. The customer submits the payer email, plan and PayPal transaction reference.
3. The operator matches the reference and amount against the PayPal account in `/customers.html`; never approve from the submitted reference alone.
4. Verification creates a 30-day entitlement for that email.
5. The operator shares the private activation code with the verified payer.
6. The customer opens `/customer.html`, uses the same email, enters the code and creates a password of at least 12 characters.
7. The server checks the active entitlement, rate-limits attempts, creates an isolated workspace and returns a session.
2. The operator independently verifies payment outside the NODUS application.
3. The operator shares the access code privately.
4. The client opens `/customer.html`, enters the code and business identity, and creates a password of at least 12 characters.
5. The server validates the code, rate-limits attempts, creates an entitlement and isolated workspace, and returns a session.
6. The client signs in with the same email and password on later visits.

The code is validated only on the server. Do not add it to HTML, JavaScript, a query string, a public form default or a committed configuration file.

## Database compatibility

PayPal.Me is a manual payment rail, not a PayPal API integration. Do not claim automatic provider verification or subscription renewal. The entitlement expires after 30 days; session authentication checks the active entitlement. Reverify each renewal and grant a new entitlement only after payment is matched. Keep historical PayPal API migrations for compatibility.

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
- A valid payment submission remains pending until founder verification.
- Verification creates a 30-day entitlement; rejection creates none.
- Activation with the verified payer email and access code creates one workspace.
- Wrong email, expired entitlement or invalid code cannot activate or access a workspace.
- The account cannot read or write another workspace's records.
- The scheduled `nodus-sales-agent` Worker has D1 and AI bindings and a working Cron Trigger.
- Persisted agent runs show read-after-write verification and honest failure states.

A green CI run is not proof of a successful production customer delivery. Record deployment, tenant-isolation, scheduled-run and support acceptance separately.
