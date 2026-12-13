# Preview environment

The rebuild branch is configured as the only enabled Pages preview branch.

- Pages project: `nodus-official`
- Preview branch: `rebuild/operational-intelligence-v1`
- Preview D1: the existing `nodus-preview` database
- Production branch: `main`
- Production D1: `nodus-official`

The preview database already contained legacy NODUS, Shopify and 3PL tables. Those tables were left intact. The rebuild added the customer identity, entitlement, business-profile and operational tables required by this branch. No production records or production bindings were changed.

The preview database is bootstrapped separately from the production migration history. Do not run the full legacy migration chain against it. Production already has migrations through `0017`; the production rollout will apply only the new `0018` and `0019` migrations after acceptance.

## The public audit at `/audit.html` and access request form at `/request-access.html` are available without login. Their submissions are stored in `nodus_access_requests` and reviewed through the unlinked `/ops/` console.

Smoke-test order

1. Confirm the Pages preview deployment completes.
2. Open `/demo.html` and run the sample analysis.
3. Check `/api/health`.
4. Test invitation activation only with a dedicated test email and preview admin token.
5. Create sample clients, projects, tasks and opportunities.
6. Run analysis, inspect evidence, update record statuses and verify stale recommendations leave the active queue.

Never use real customer records in preview.
