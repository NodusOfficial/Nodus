# NODUS — Build and Release State

## Product definition

NODUS is a Business Operating Intelligence System. It observes business signals, maintains memory, infers opportunities and risks, verifies findings, ranks actions and learns from recorded outcomes.

NODUS is not a chatbot, CRM, project manager or generic collection of agents. Those are implementation details, not the product.

## Implemented product surface

- Operational Briefing as the first authenticated screen.
- Business workspace for clients, projects, tasks and opportunities.
- Business Memory with communication history, relationship edges and dependencies.
- Opportunity and risk inference.
- Prior/evidence/updated probability estimates for supported business metrics.
- Independent verification, alternative explanations and evidence confidence.
- Priority scoring across impact, urgency, confidence, evidence strength and expected outcome.
- Operations Feed and recommendation outcomes: accepted, rejected, ignored and completed.
- Feedback-driven priority adjustment.
- Forecast outcome evaluation with Brier scores.
- Scheduled intelligence cycles with organization-level intervals.
- Magic-link authentication and onboarding.
- Manual private-access activation and private operator suspension/reactivation.
- Synthetic product demonstration and server-delivered sales enquiry form.
- Sentry, PostHog and Resend integration code with runtime configuration.

## Database and security

Migrations are maintained in `database/migrations`. Tenant-owned tables use `organization_id`, RLS and composite relationship constraints. Private activation and settings functions are executable only by the service role. The latest Supabase security advisor check reported no warnings.

## Access and commercial operation

Evaluation workspaces have limited manual operating capacity. Private access is approved and activated by the NODUS operator. The activation code is a server-side secret. No public fixed-price checkout or payment-provider integration is part of this access model.

## Release gates

The rebuild is not considered production-launched until all of the following are completed:

1. Configure Supabase Auth email delivery and dashboard redirect allow-list.
2. Set production Cloudflare secrets and public runtime bindings.
3. Verify PAYPAL_ME_URL, the operator email allowlist and private payment-review controls are configured.
4. Configure Resend sender and recipient details for the contact route.
5. Configure Sentry and PostHog project keys if those services are to be used.
6. Deploy both applications to their production Cloudflare targets.
7. Complete browser acceptance with a real authorized tenant and verify tenant isolation, scheduled execution, access activation, feedback and recovery.

A passing build is not a substitute for production acceptance.
