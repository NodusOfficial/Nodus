# Supabase email authentication setup

NODUS uses Supabase passwordless email authentication with the PKCE flow.

## Required hosted-project configuration

In Supabase Dashboard → Authentication → URL Configuration:

- Set Site URL to `https://nodus-official.pages.dev`.
- Add `https://nodus-official.pages.dev/auth/callback` to the redirect URL allow list.
- For local development only, add `http://localhost:3000/auth/callback`.
- Do not leave localhost as the hosted project's Site URL.

## Magic-link email template

In Authentication → Email Templates → Magic Link, use Supabase's generated confirmation URL:

    <h2>Sign in to NODUS</h2>
    <p>Use this one-time link to confirm your email and open your workspace:</p>
    <p><a href="{{ .ConfirmationURL }}">Continue to NODUS</a></p>
    <p>If you did not request this link, you can ignore this email.</p>

Do not construct the verification URL from `{{ .SiteURL }}` when the client supplies a redirect destination. A custom token-hash template must use the approved redirect destination (`{{ .RedirectTo }}`) and the application's verification handler.

## Expected flow

1. `access.js` requests a magic link with `emailRedirectTo=https://nodus-official.pages.dev/auth/callback`.
2. Supabase verifies the one-time link.
3. The browser returns to `/auth/callback` with a PKCE authorization code.
4. `auth-callback.js` exchanges the code with `exchangeCodeForSession`.
5. NODUS confirms a session exists, then opens `/daily-briefings`.

The callback displays an explicit error instead of leaving the user on a blank or unchanged page.

## Log-based acceptance check

For a production sign-in, the Supabase Auth verification request must contain:

    redirect_to=https://nodus-official.pages.dev/auth/callback

If it contains `http://localhost:3000`, the hosted Auth URL configuration or Magic Link email template is still wrong. A successful `/auth/v1/otp` response only proves that Supabase accepted the email request; it does not prove that the browser callback established a session.

## Product access and paid delivery

Core NODUS workspace use is not conditional on payment. Paid engagements cover recurring briefings and generated business assets on an agreed cadence. NODUS must show only outputs that were actually generated and persisted; failed cycles, missing source evidence and incomplete deliverables must remain visible as such.