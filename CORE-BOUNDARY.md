# VishnAI Core Repository Boundary

**Status:** Active boundary; legacy extraction is in progress.

## What belongs here

- Domain model and typed operational state.
- Evidence, provenance, uncertainty and memory.
- Deterministic reasoning and prioritisation.
- Orchestration, task lifecycle and specialist contracts.
- Permission policy, approval and execution controls.
- Verification, feedback and outcome evaluation.
- Runtime adapters required to execute the core system.
- Unit, integration, fault-injection and security tests for these mechanisms.

## What does not belong here

- Public homepage, research landing pages, marketing pages and visual identity experiments.
- Brand imagery, public-site typography and animation.
- Sales collateral, pricing pages and general go-to-market documents.
- Customer-facing standalone web applications that can be deployed independently.
- Research papers and experiment result narratives. The research repository owns them; core may link to them.

A product UI may live in a separate repository. The core exposes stable, documented interfaces; it does not absorb the presentation layer.

## Existing legacy material

The current default branch contains the following categories from the previous combined product:
- Public HTML/CSS/JS pages and the React public site.
- Customer and founder workspace interfaces.
- Billing, sales and customer lifecycle pages.
- Cloudflare Pages static asset bundling and deployment configuration.
- Core engine modules, specialist orchestration, data access, schemas and tests.

This is a known boundary violation, not a reason to delete files in bulk. Some API routes and Worker handlers are currently coupled to the legacy UI and database layout.

## Extraction sequence

1. Freeze new public-site work in this repository. The public website is owned by Vishn-AI/website.
2. Identify current deployed product entry points and their dependencies before moving anything.
3. Extract the public company website first, preserving route behaviour and deployment configuration in the website repository.
4. Separate customer-facing application interfaces from core runtime APIs. Create a dedicated product-interface repository only when its deployment contract is clear.
5. Move the intelligence engine and its tests behind explicit module boundaries.
6. Replace implicit file coupling with versioned API contracts and integration tests.
7. Remove legacy public-site and commercial files only after the replacement is deployed, verified and rollback is available.

## Non-negotiable safety and integrity properties

- Tenant identity is derived from authenticated server-side context, never trusted from user-controlled request fields.
- Every tenant-owned read, write, memory record, task, connector credential and audit event is tenant-scoped.
- Model output is untrusted input. Validate schemas, provenance, source references and allowed actions.
- Missing, conflicting or stale evidence must remain visible.
- Unknown action types fail closed.
- External side effects require explicit authority and approval.
- A task is complete only after the resulting state is independently checked.
- Retryable operations need idempotency keys and bounded retry policy.
- Failure, partial failure and no-op are distinct states.
- No research or product claim exceeds the evidence in tests and deployed observations.

## Completion criteria for the repository split

- Public website builds and deploys from Vishn-AI/website.
- Core repository has no public marketing pages or brand asset pipeline.
- Core package has explicit entry points and no dependency on website components.
- Runtime and product interfaces communicate through documented, tested contracts.
- CI runs core tests independently of website builds.
- Legacy routes are retired only after live parity and rollback checks pass.
