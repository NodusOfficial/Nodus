# Customer access operations

NODUS uses operator-issued, single-use invitations. Public self-service registration is disabled.

## Configure the operator secret

Set `NODUS_ADMIN_TOKEN` as a Cloudflare Pages secret for the production environment. Never commit the token or place it in frontend JavaScript.

## Issue an invitation

After manually approving access, send a server-side request to the deployed Pages origin:

```sh
curl -X POST "https://YOUR-PAGES-ORIGIN/api/admin/invitations" \
  -H "Authorization: Bearer $NODUS_ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  --data '{"email":"customer@example.com"}'
```

The response contains a one-time activation URL. Send it only to the invited email address. The token is stored as a hash, expires after seven days and is marked used after activation. Issuing the invitation also creates a manual `nodus_workspace` entitlement. The operator must issue it only after commercial approval and payment confirmation.

## Activate

The customer opens the invitation URL, confirms the invited email, enters their company name and chooses a password of at least 12 characters. NODUS creates the account and workspace using the existing customer identity tables.

## Public requests

Prospects can run the public self-reported operational diagnostic at `/audit.html` or submit a request at `/request-access.html`. Requests are stored in `nodus_access_requests` and reviewed in the operator console. Approving a request creates a single-use invitation and a manual workspace entitlement.

## Operator console

Use the unlinked `/ops/` route to view workspace counts, issue invitations and revoke pending invitations. Enter the Cloudflare admin token; the page keeps it in memory only and never writes it to local storage.

## Important

- Invitations use the existing `customer_invitations` and `customer_entitlements` tables.
- The endpoint does not collect payment or create a subscription.
- Workspace access is checked on login and on authenticated API requests.
- The admin token is required. If it is absent, invitation creation is unavailable by design.
