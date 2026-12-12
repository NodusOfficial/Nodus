# NODUS access and commercial control

## Client journey

1. A prospect reviews the product and selects a 30-day plan at `/billing.html`: Starter ($299), Growth ($399) or Scale ($499).
2. The customer pays the exact plan amount through the configured PayPal.Me link, using the business email that will own the workspace.
3. The customer submits the payer email, selected plan and PayPal transaction reference through the billing page. The submission remains pending; it does not grant access.
4. The operator matches the transaction reference, payer and amount against the PayPal account, then verifies the submission in `/customers.html`. Verification creates a 30-day entitlement.
5. Only after verification does the operator share the private `NODUS_ACCESS_CODE`. The customer opens `/customer.html`, enters the same payer email and code, and creates a separate workspace.
6. The operator can suspend or close the account or workspace when access should end. Renewal is manual and requires a new verified payment.

## Secret configuration

Set a Cloudflare Pages secret named `NODUS_ACCESS_CODE` to the value distributed to approved clients, and set the public `NODUS_PAYPAL_ME_URL` variable to the operator's HTTPS PayPal.Me profile URL. The application never embeds or returns the access-code secret. The payment page and submission API remain disabled until a valid PayPal.Me destination, the required D1 tables and the founder token are configured. The code endpoint fails closed, applies a D1-backed rate limit, compares the supplied value in constant time, and creates an account and workspace only when both the code and an active verified entitlement for the same email exist.

The access code is a shared bearer credential and is not proof of payment. The active entitlement is created only by the operator's payment verification action. Keep code distribution controlled, verify the payment before sharing, and rotate the secret if compromised. PayPal.Me verification is manual; NODUS does not perform provider API checkout or automatic recurring billing.

## Agent delivery and verification

The customer sales agent is tenant-scoped. Its deterministic review produces priorities from recorded lead, activity and follow-up evidence. AI output is advisory, not the authority for a factual claim or a successful execution. External messages, CRM writes, price changes, discounts and commercial commitments remain approval-gated or disabled.

An agent run must:
- capture the workspace and source records used;
- distinguish observed facts, inferred risks and missing data;
- generate proposals with explicit evidence references;
- execute only permitted internal actions;
- read persisted records back after writes;
- compare the persisted result with the intended result;
- mark the run failed or partial when verification fails;
- retain an auditable run record and report exceptions.

A completed analysis is not proof of a completed external sales outcome. NODUS must say what it did, what it verified, what remains pending and what it could not do.

## Required environment

- `NODUS_ACCESS_CODE`: private shared client activation code.
- `NODUS_ADMIN_TOKEN`: founder operations credential.
- `LEADS_DB`: Cloudflare D1 database with customer, entitlement, sales-agent and rate-limit migrations.
- `AI`: optional Workers AI binding. Deterministic pipeline review must remain usable if AI is unavailable.

Do not place secrets in HTML, JavaScript bundles, README files, logs or customer-visible responses.
