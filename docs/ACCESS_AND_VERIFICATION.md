# NODUS access and commercial control

## Client journey

1. A prospective client contacts NODUS to describe the sales operation, systems, constraints and expected outcomes.
2. NODUS and the client agree scope and payment directly. No checkout, fixed public tiers, PayPal integration or automated recurring billing is used.
3. The operator independently confirms payment outside the NODUS application.
4. The operator shares the private access code with the confirmed client.
5. The client opens `/customer.html`, enters the code, business email, name, company and a password, then receives a separate workspace.
6. The operator can suspend the account or workspace when access should end.

## Secret configuration

Set a Cloudflare Pages secret named `NODUS_ACCESS_CODE` to the value distributed to approved clients. The application never embeds or returns this secret. The code endpoint fails closed when the secret is absent, applies a D1-backed rate limit, compares the supplied value in constant time, and creates an account, workspace and active entitlement only after a valid code is presented.

The current code is a shared bearer credential. It does not prove a payment by itself and cannot distinguish a paying client from anyone else to whom the code is forwarded. Keep distribution controlled, verify payment before sharing, and rotate the secret if compromised. For stronger isolation later, replace the shared code with individually issued, single-use invitation tokens.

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
