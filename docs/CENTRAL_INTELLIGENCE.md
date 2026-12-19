# Vishn AI Central Intelligence operating loop

## Purpose

Central Intelligence is the single orchestration boundary for the current Vishn AI Revenue Operations release. It coordinates deterministic specialist modules and returns one evidence-backed operating decision to the customer workspace.

It is not a free-form chatbot and does not receive authority to perform external business actions.

## Operating stages

1. **Business memory** — build a workspace-scoped snapshot from authorised opportunities and recorded customer activities.
2. **Opportunity and risk analysis** — detect overdue follow-ups, inactivity, missing next steps and data-quality issues.
3. **Recommendation** — propose internal operator actions from deterministic findings.
4. **Independent verification** — challenge each proposal against the current source records and reject unsupported findings.
5. **Delivery** — publish a structured operating decision, stage trace, evidence references and approval boundary.

## Output contract

The operating decision contains the objective and deterministic focus classification; an executive summary and portfolio metrics; verified internal actions with source references and expected next steps; a stage-by-stage execution trace; evidence-quality diagnostics and the historical baseline when sample requirements are met; and explicit authority guardrails.

## Authority boundary

Central Intelligence does not send email, WhatsApp or other customer communications; generate customer-facing message drafts; write to external CRMs or calendars; change prices, negotiate, make commitments or close opportunities. Every proposed action remains subject to human review. The authenticated customer session determines the workspace; objective text cannot select another tenant.

## Verification

The Central Intelligence test suite checks the deterministic operating loop, evidence verification, insufficient-data handling, objective validation and approval boundaries. The customer workspace renders the decision trace and verified internal actions in its operating brief.

A successful CI run is not production acceptance. Live onboarding still requires founder authentication, tenant-isolation testing, scheduled-run verification, backup/recovery checks and operational support controls.
