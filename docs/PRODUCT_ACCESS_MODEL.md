# NODUS — open product access contract

**Status:** Product and implementation contract  
**Scope:** All currently implemented core workspace capabilities

## Product promise

A business can create a private NODUS workspace and use the full set of capabilities that are implemented and exposed in the product. Access is not restricted to a teaser, a one-off assessment, a daily briefing, a weekly report or artificial feature tiers.

The product must prove value through useful work performed against the user's authorised business context. It must not claim work, integrations, verification or outcomes that did not occur.

## User journey

1. A visitor opens the public homepage and selects **Open workspace**.
2. The visitor requests a secure email sign-in link. Authentication creates a user account when needed.
3. A first-time user establishes an organisation workspace through onboarding.
4. The user lands on Business Reality, not a scheduled briefing or report.
5. The user can navigate the complete current workspace: Business Reality, Intelligence, Assets, Commitments, Opportunities, Risks, Clients, Projects, Tasks, Operational Memory, Insights, and Control & Assurance.
6. The user can submit signals, create supported records, inspect source-linked findings, generate and export available assets, manage internal tasks, record feedback and inspect verification history.
7. The user can contact NODUS to discuss integrations, bespoke workflows or additional services beyond the currently implemented product.

## Current capability boundary

The workspace currently provides organisation-scoped business context and records, a deterministic intelligence cycle, five persistent operational assets, source-linked recommendations, internal task workflows, outcome/feedback records, verification history and supported exports. It also includes an independent deterministic work planner that turns supported business objectives into reviewable plans, evidence checklists and exportable Markdown; users may explicitly create internal tasks from those plans.

The optional `/work` single-task workbench is a separate bounded utility. It is not the full product and does not persist business memory.

Scheduled daily briefings and weekly reports are deferred from the primary product experience. They must not dominate onboarding, navigation or the default workspace route.

The following are not to be advertised as live unless implemented, deployed and tested: independently trained NODUS foundation model, autonomous customer communications, external CRM/calendar writes, financial execution, employee assignment and notification, continuous third-party monitoring, and guaranteed revenue or productivity gains.

## Evidence and honesty rules

- Distinguish user-provided signals from independently corroborated facts.
- Every material recommendation must expose its rationale, evidence and known limitations.
- A generated asset is a deliverable, not proof that the underlying business condition is true.
- A proposed action is not an approved action; an approved action is not an executed action.
- An internal task being created or completed is not proof that a customer commitment was fulfilled.
- Distinguish recorded business value, estimated exposure, observed change and verified realised benefit.
- State the measurement period, baseline, source and attribution limits for any claimed benefit.
- If evidence is missing, show the unknown. Do not invent a number or confidence score.

## Security and access rules

- Every organisation's records and assets must remain isolated by authenticated organisation membership and row-level security.
- Do not make private workspace data public to remove access friction.
- Authentication protects the workspace; it is not a commercial feature tier.
- Consequential external actions remain blocked unless a future implementation adds explicit policy, approval, idempotency, audit and verification controls.
- Rate limits and fair-use controls may protect shared infrastructure but must not silently turn core capabilities into a teaser.

## Acceptance criteria

- A new user can sign in and create a workspace without a founder-issued invitation.
- The user lands on Business Reality by default.
- The primary navigation exposes the currently implemented operational capabilities.
- Daily/weekly report pages are not the default experience or primary navigation.
- Workspace data and generated assets persist across reloads.
- A user in one organisation cannot read or mutate another organisation's data.
- Product copy accurately states current limitations and does not claim unsupported autonomy or outcomes.
