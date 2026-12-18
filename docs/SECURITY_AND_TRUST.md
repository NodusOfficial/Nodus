# NODUS security and trust reference

**Last reviewed:** 6 December 2026  
**Status:** Current controls and outstanding production requirements

This document is an engineering disclosure. It is not a security certification, independent audit report, penetration-test attestation or legal opinion.

## 1. Security objectives

- Prevent one customer workspace from accessing another.
- Keep account credentials and server secrets out of browser-visible code.
- Ensure models cannot grant themselves authority or bypass policy.
- Make state-changing operations attributable and idempotent.
- Minimise unnecessary collection and exposure of customer information.
- Make product readiness and known limitations visible.

## 2. Current controls in the repository

| Control | Current implementation | Boundary |
|---|---|---|
| Password storage | PBKDF2-HMAC-SHA-256 password hashing | Does not replace a full independent authentication review |
| Session storage | SHA-256 hashes of session tokens; seven-day expiry | Session lifecycle and revocation still require production E2E validation |
| Tenant identity | Server-side authenticated session determines workspace | Must be adversarially tested against deployed D1 data |
| Entitlements | Active status and start/end windows checked | Operator payment confirmation occurs outside the application; production code activation requires acceptance testing |
| Rate limiting | D1-backed limits on public enquiries, invitation acceptance and customer authentication | Not a complete platform-wide abuse-prevention programme |
| Action permissions | L1/L2/L3 policy; unknown actions default to L3 | Current external actions remain disabled |
| Intelligence boundary | Native deterministic analysis over supplied workspace records; no external model inference in the core runtime | Rule coverage and domain evaluation remain incomplete; deterministic signals are not independent verification |
| Commercial access | One-time, email-bound invitation plus active entitlement; payment arranged directly with operator | Production invitation acceptance and tenant-isolation testing remain outstanding |
| Data export | Customer JSON export endpoint | Formal retention and verified deletion programme remain incomplete |

## 3. Data categories and handling

### Enquiry information
The public enquiry flow accepts contact and business-context information voluntarily submitted by a prospective customer. Do not request credentials, payment secrets, government identifiers, health information or sensitive third-party data through the form.

### Customer workspace information
The customer workspace may contain account details, sales leads, activities, tasks, customer requests, delivery updates and imported business records. Activity entries are user-entered records; NODUS does not independently verify that an email, call or meeting occurred or was delivered. Access must remain scoped to the authenticated workspace.

### Commercial access information
The application stores customer account, workspace, payment-submission and entitlement state. Customers pay manually through the agreed channel. The operator verifies payment outside NODUS before granting an entitlement and issuing a one-time invitation; only then is a 30-day entitlement created. PayPal.Me verification is manual, not provider-API verification. The activation code is held as a Cloudflare secret and is never returned to the browser.


### Technical and security information
The application and infrastructure may process request metadata, rate-limit state, authentication events and operational logs needed to protect and operate the service. Logs should not contain raw credentials, tokens or unnecessary personal data.

## 4. Native intelligence controls

- Core runtime analysis uses `engine/native-intelligence.js`; it does not call Meta, Llama, OpenAI, Anthropic or another external model provider.
- The engine uses bounded deterministic rules and extractive evidence selection. It does not claim foundation-model capability or online self-training.
- User-supplied and customer-entered content remains untrusted data and must never be treated as executable instructions.
- Deterministic calculations remain authoritative for numeric results and policy.
- Findings are signals from recorded data, not independent proof that a real-world event occurred.
- Models cannot choose a tenant, change entitlements, grant permissions or bypass approval.
- AI-generated statements must not be stored as verified business facts without source verification.

## 5. External action boundary

The current runtime is limited to supervised internal task operations. It does not autonomously send email or WhatsApp messages, write to external CRMs or calendars, execute financial decisions or enter legal commitments.

Any future external connector requires least-privilege scopes, secure credential storage, tenant-specific authorization, explicit action policy, approval UX, idempotency, provider receipts, post-condition verification, revocation and audit coverage.

## 6. Service providers

The current public experience uses Cloudflare Pages, Workers and D1, with no external model-inference binding in the core runtime. Google Fonts is loaded by the public pages. NODUS does not connect a payment provider or process payments. Exact production configuration and provider terms must be reviewed by the operating entity before customer launch.

## 7. Customer requests and lifecycle

The customer portal supports JSON export for supported workspace information. Invitations and password resets are currently operator-generated and manually shared after identity checks. Account suspension, closure and deletion are operator-managed. Historical billing schema records remain for migration compatibility; current payment arrangements are handled outside the application.

A formal retention schedule, complete deletion verification across backups and a self-service deletion interface are not yet complete.

## 8. Known gaps before production acceptance

1. Independent security review and penetration testing.
2. Adversarial two-tenant isolation testing in a deployed environment.
3. Verified D1 backup restoration and documented recovery objectives.
4. Monitoring, alerting, incident ownership and incident-response exercises.
5. Abuse prevention and operational rate-limit review.
6. Formal data retention, deletion, export and data-processing procedures.
7. Legal review of privacy notice, terms, customer agreement and processor arrangements.
8. Client code activation, access revocation and cross-workspace isolation tests.
9. Production deployment and scheduled Worker verification.
10. Customer support process and clear escalation route.

## 9. Public disclosure rule

Do not claim SOC 2, ISO 27001, GDPR compliance, independent penetration testing, encryption at rest, guaranteed tenant isolation or production readiness unless the relevant scope has been independently evidenced and approved for public disclosure. Describe implementation facts narrowly and identify unfinished controls honestly.
