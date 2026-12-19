# Vishn AI access and commercial control

## Client journey

1. A prospect reviews the product and submits the operating profile at /contact.html.
2. Vishn AI reviews the business, revenue process and problem to be solved.
3. The customer and operator agree scope, deliverables, duration, support and commercial terms directly.
4. The customer pays manually through the agreed channel, such as PayPal.Me.
5. The operator independently verifies payment outside Vishn AI.
6. The founder enters the approved business email and access duration in /customers.html.
7. Vishn AI creates a time-bounded entitlement and a unique, single-use invitation tied to that email. The invitation expires after 72 hours.
8. The customer opens the invitation link at /customer.html, creates a password and activates an isolated workspace.
9. Workspace provisioning creates Business Memory and default review settings. The customer completes business onboarding and imports authorised pipeline records.
10. The founder and customer review the first intelligence report, internal tasks and delivery outcomes.

## Security controls

- Founder operations require the server-side Vishn AI_ADMIN_TOKEN secret.
- The invitation token is random, stored only as a SHA-256 hash and accepted once.
- Invitation acceptance checks token validity, expiry, unused state and an active entitlement for the same business email.
- Passwords are hashed server-side; session tokens are stored as hashes.
- Customer requests derive workspace identity from the authenticated session, never from a client-supplied workspace ID.
- Rate limits protect public enquiry, invitation acceptance and customer authentication routes.
- The public site does not collect payment credentials or transaction references.
- Payment verification remains an operator responsibility outside the application.

## Agent delivery and verification

The customer sales intelligence process is tenant-scoped. Deterministic analysis identifies overdue follow-ups, stale opportunities, missing next steps and unreliable deal values. An independent verifier challenges each proposed recommendation against current workspace records. Only verified recommendations are published or converted into internal tasks.

Confidence describes the evidence supporting an operational condition. It is not a probability of conversion or revenue. AI output is advisory and cannot override deterministic checks, create unsupported facts or execute external actions.

A completed analysis is not proof of a completed external sales outcome. Vishn AI reports what it observed, recommended, verified and left for human action.
