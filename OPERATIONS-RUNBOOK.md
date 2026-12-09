# NODUS launch and operations runbook

This runbook covers the code-side launch path. It does not configure PayPal credentials, create a PayPal plan, apply changes to a remote Cloudflare account, or prove production readiness.

## 1. Cloudflare Pages project

Connect the GitHub repository `NodusOfficial/Nodus` to the intended Pages project.

- Production branch: `main`
- Build command: `npm run build`
- Build output directory: `.`
- Build runtime: Node.js 22
- Advanced-mode Worker entry: `_worker.js`

The build embeds the static pages into the Worker. Do not deploy only the HTML files or skip the build.

## 2. Bindings and non-PayPal configuration

Configure the production Pages/Worker environment:

| Name | Type | Required for |
|---|---|---|
| `LEADS_DB` | D1 binding | Leads, sales, agent, billing and customer records |
| `AI` | Workers AI binding | AI-assisted plans and sales reviews |
| `NODUS_ADMIN_TOKEN` | Secret | Founder API and rate-limit keying |
| `NODUS_APP_URL` | Variable | Canonical HTTPS application URL |


Keep preview and production bindings separate. Never put the founder token in a public HTML file, source code, URL or client-side JavaScript.

## 3. Apply D1 migrations

Back up the production database before changing its schema. Apply the following files in this exact order to the database bound as `LEADS_DB`:

1. `schema/0001_initial.sql`
2. `schema/0003_agent_operations.sql`
3. `schema/0004_sales_management.sql`
4. `schema/0005_general_operations.sql`
5. `schema/0006_lead_business_type.sql`
6. `schema/0007_paypal_billing.sql`
7. `schema/0008_unified_engine.sql`
8. `schema/0009_request_rate_limits.sql`
9. `schema/0010_customer_workspaces.sql`
10. `schema/0011_customer_password_recovery.sql`
11. `schema/0012_customer_account_lifecycle.sql`
12. `schema/0013_customer_sales_agent.sql`
13. `schema/0015_manual_payments.sql`

There is no `0002` migration in this repository. Do not infer or invent one. Migration 0013 creates the customer CRM, sales-agent settings, persisted agent runs and internal tasks. `docs/future/0014_workspace_sales_operations.sql` is reserved for a separate, currently unused `workspace_*` data model; do not apply it until the application APIs are migrated to that model.

The production database has been schema-checked and the active migrations 0001 and 0003–0013 are recorded in Wrangler's standard `d1_migrations` ledger. The reserved 0014 schema is stored outside `schema/` and is not included in active migrations. Migration 0015 adds the manual PayPal.Me ledger and expands entitlement source types. Use the dedicated configuration for future checks and updates:

```sh
npx wrangler d1 migrations list LEADS_DB --remote --config wrangler.migrations.toml
npx wrangler d1 migrations apply LEADS_DB --remote --config wrangler.migrations.toml
```

Back up the production database before applying any future migration. Do not run individual migration files with `d1 execute`; that bypasses migration tracking.

## 4. Build verification

Before deployment, run:

```sh
npm ci
npm run check
npm test
npm run build
```

The repository CI performs syntax/interface checks, unit tests and the Worker build. A passing CI run is not a substitute for D1 integration tests or a live deployment check.

## 5. Scheduled sales agent

The scheduled sales agent is a separate Cloudflare Worker. Deploy it after migration 0013 is applied and the `LEADS_DB` and `AI` bindings are verified:

```sh
npx wrangler deploy --config wrangler.sales-agent.toml
```

Confirm the Worker `nodus-sales-agent` has actually been deployed with the Cron Trigger `*/15 * * * *`, verify the D1 and Workers AI bindings, and inspect successful invocation logs. The Pages deployment does not deploy this separate Worker. It processes active, entitled workspaces only. It generates evidence-backed internal tasks and advisory AI analysis; it does not send messages or make commercial commitments.

## 6. First deployment checks

After deploying from Cloudflare:

1. Open `/api/health`.
2. Confirm lead intake, sales operations and agent planning show the expected configuration.
3. Confirm customer authentication, workspace, password recovery, export and deletion capabilities are detected.
4. Open `/founder.html` and verify founder authentication.
5. Open `/sales.html` and confirm the pipeline and follow-up queue load.
6. Open `/customers.html` and confirm the customer operations desk loads.
7. Open `/billing.html`. Subscription checkout remains disabled until PayPal application credentials, webhook ID, D1 billing tables and the matching tier-specific plan ID are configured. Each PayPal plan is checked server-side against its exact monthly USD price.
8. Test customer invitation, activation, login, logout, password reset, workspace request, update delivery, data export, suspension and deletion in a non-production environment first.

Do not upload real customer datasets until workspace isolation has been tested with at least two distinct customer accounts.

## 7. Customer onboarding sequence

1. Confirm the payment or other approved entitlement exists for the exact billing email.
2. In `/customers.html`, issue an invitation to that email.
3. Share the one-time invitation link only with the verified customer through an appropriate channel. The link expires after 72 hours.
4. The customer creates a password of at least 12 characters at `/customer.html`.
5. Publish delivery milestones and respond to customer requests from the customer operations desk.
6. If account recovery is needed, verify the customer's identity before issuing a one-time reset link. It expires after one hour.
7. If access must stop, suspend or close the workspace. For a verified deletion request, confirm the exact billing email and use the deletion workflow. Billing records remain for payment/accounting reconciliation.

Invitation and password-reset emails are not automatically sent by this build. The operator must share links manually until a verified email-delivery provider is configured.

## 8. Launch controls still requiring external verification

- PayPal application credentials, webhook registration, optional one-time price, and three recurring plan IDs (Starter USD 299/month, Growth USD 399/month, Scale USD 499/month).
- Live sandbox payment, subscription, refund, cancellation and webhook event tests.
- Independent security review and cross-tenant isolation tests.
- Backup restoration, monitoring, alerting and incident response.
- Reviewed customer contracts, privacy programme, retention schedule and support commitments.
- Actual customer validation, paid pilots and evidence of delivered outcomes.

An adult legally authorised to operate the payment account and approve customer agreements must control those financial and contractual arrangements. Do not use another person's payment credentials without their explicit authorisation.


## 9. GitHub Actions deployment secret

The Pages deployment workflow requires the repository Actions secret `CLOUDFLARE_API_TOKEN`. Add a Cloudflare API token with the minimum permissions required to deploy the intended Pages project under **GitHub → Settings → Secrets and variables → Actions**. Do not paste the token into chat, issues, commits or workflow files.

The workflow now fails if this secret is absent. A green deployment job must include a successful **Deploy NODUS Pages project** step; a skipped deploy step is not a deployment.


## PayPal.Me initial payment operations

1. The authorised adult account operator shares the official PayPal.Me link privately with an approved customer after the pilot scope and terms are confirmed. Store the verified base URL only as the NODUS_PAYPAL_ME_URL Cloudflare Pages secret. The public billing API returns only an availability flag and never returns the URL; do not share the link in this chat.
2. Migration 0015 is applied to the production D1 database. On a new environment, back up D1 and apply it through the dedicated migrations configuration.
3. Deploy the Pages Worker and verify /api/billing/config reports manual_payment_available=true and manual_payment_mode=operator_verified. The public page displays a request-for-instructions link, not a payment URL.
4. The customer pays using the link supplied directly by NODUS, then submits the business billing email, tier and transaction reference at /billing.html.
5. The authorised operator opens /customers.html, compares the exact transaction, payer, amount and completed status in the receiving account, then selects Verify payment & grant 30 days. Reject pending, reversed, duplicate or mismatched transactions.
6. Only a verified submission creates a 30-day manual entitlement. The operator then issues the invitation using the matching billing email. Renewal requires a new payment and a new verification; there is no automatic recurring charge in this initial path.
7. Never request PayPal credentials, card details or security codes. A submitted reference is a claim, not proof of payment.

PayPal's India terms require individual account holders to be at least 18 and state that Indian receiving accounts support international payments, not domestic Indian payments. The receiving account must be genuinely owned and operated by an eligible adult; do not share credentials or represent an adult's account as a minor's account.
