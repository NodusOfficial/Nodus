# Core repository boundary

**Status:** Enforced.

## Purpose

This repository is the implementation of Vishn's core business-operations intelligence. It owns domain state, algorithms, memory, specialist execution contracts, orchestration, cybernetic feedback, authority, verification and evaluation.

## Included

- `engine/`: executable domain and intelligence modules.
- `core/`: stable import surface for the system.
- `functions/`, `workers/`, `supabase/`: runtime and persistence adapters.
- `schema/`: versioned data structures and migrations.
- `tests/`: core, adapter, security and regression tests.
- `docs/`: technical architecture and implementation contracts.

## Excluded

- Public HTML, CSS, images, fonts, icons, animation and website scripts.
- Product landing pages, pricing, legal website pages and public-facing content.
- Customer/founder UI applications and desktop presentation clients.
- Marketing, sales and go-to-market collateral.
- Public research articles and publication assets.

These belong in dedicated repositories. The website is maintained in [Vishn-AI/website](https://github.com/Vishn-AI/website); research belongs in [Vishn-AI/research](https://github.com/Vishn-AI/research).

## Runtime boundary

Adapters authenticate the actor, derive tenant scope, load authorised records and pass structured inputs into core functions. Core algorithms must not trust tenant identifiers supplied by untrusted callers. Persistence adapters enforce tenant isolation and record provenance. External side effects require policy evaluation, explicit authority and independent postcondition verification.

## Engineering invariants

1. Unknown actions fail closed.
2. Model output is untrusted and cannot establish facts, permissions or successful execution.
3. Every accepted finding must resolve to supplied source evidence.
4. Missing or conflicting evidence remains explicit.
5. Specialist failures are isolated and surfaced; they are not converted into fabricated success.
6. Mutations are idempotent and tenant-scoped.
7. Execution and verification are distinct stages.
8. Tests cover normal, boundary, failure and adversarial cases.
9. Product and research claims never exceed observable implementation evidence.
