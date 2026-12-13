# Customer access operations

NODUS uses operator-issued invitations. Public self-service registration is disabled unless the deployment explicitly sets `NODUS_ALLOW_SELF_SIGNUP=true`. Do not enable it for the paid workspace.

## Configure the operator secret

Set `NODUS_ADMIN_TOKEN` as a Cloudflare Pages secret for the production environment. Never commit the token or place it in frontend JavaScript.

## Issue an invitation

After approving a customer, send a server-side request to the deployed Pages origin:

```sh
curl -X POST "https://YOUR-PAGES-ORIGIN/api/admin/invitations" \
  -H "Authorization: Bearer $NODUS_ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  --data '{"email":"customer@example.com","organization":"Customer Company"}'
```

The response contains a one-time activation URL. Send that URL only to the invited email address. The token is stored as a hash, expires after seven days and is marked used after activation.

## Activate

The customer opens the invitation URL, confirms the invited email and chooses a password of at least 12 characters. NODUS creates the organization owner account and starts a session.

## Important

- The endpoint creates a new organization and its first owner. Team invitations are a later feature.
- The endpoint does not collect payment. Commercial approval and payment confirmation remain an operator process.
- If the admin token is absent, invitation creation is unavailable by design.
