# VISHN AI

**Vishn AI is an independent AI systems and intelligence research organisation.** We investigate how intelligent systems can understand complex environments, form and revise models of reality, coordinate specialised processes, and complete consequential work with verifiable results.

Our work has two connected tracks:

1. **Research** — foundations, architectures, evaluation methods and experiments for more capable, reliable and general intelligent systems. Research claims must be supported by methods, evidence, reproducible results and explicit limitations. Open questions remain open; prototypes are not presented as scientific breakthroughs.
2. **Systems** — working AI systems applied to real operational problems. The current software foundation focuses on business operations: commitments, customers, opportunities, projects, risks, evidence, decisions and outcomes.

## The systems thesis

Useful intelligence is not a fluent answer. It is a disciplined process that builds and updates a model of the situation, identifies what matters, chooses bounded work, checks its own outputs and records what actually happened.

The intended operating loop is:

`Signals + Events + Evidence + Context + Intent
→ Reality Construction
→ Reasoning and Prioritisation
→ Specialist Work
→ Verification
→ Delivery
→ Feedback and Model Revision`

The system must distinguish observed facts, inferred conclusions, proposals, approved actions, completed work and verified outcomes. Missing evidence remains missing. Confidence is meaningful only when its basis can be explained.

## Current software foundation

The repository contains a Cloudflare Workers/Pages application, a Supabase-backed business intelligence and commitment-execution system, specialist task workflows, a public bounded workbench, and a Tauri desktop shell.

Implemented components include:

- A deterministic commercial-assurance and business-analysis engine.
- A model-free operational kernel that converts supported financial and contractual findings into evidence-backed operation contracts, assigns capability-matched specialist workers and verifies plan structure.
- A local operational monitor that reads authorised CSV exports from a selected folder, rechecks them on a schedule while the browser is open, compares snapshots, surfaces new or changed exceptions and exports an operational report.
- Tenant-scoped business records, commitments, events and operational assets.
- An event-driven orchestration cycle with Memory, Opportunity, Risk, Recommendation and Verification workers.
- Evidence-linked recommendations and persistent operational snapshots.
- A commitment lifecycle with explicit states and outcome records.
- A public micro-work inference endpoint with rate limits and bounded input.
- Human approval boundaries for consequential internal work.
- Research and system documentation describing architecture, contracts and known limitations.

The operational kernel currently plans and structurally verifies bounded work; it does not execute customer contact, accounting mutations or other external actions. It makes zero language-model calls. The local monitor can re-read four named CSV exports (`invoices.csv`, `payments.csv`, `contracts.csv`, `commitments.csv`) while its browser page remains open. It is not yet a cloud-resident scheduler or a direct accounting integration. When an exception disappears from a later snapshot, the monitor labels it no longer detected—not resolved.

These components do **not** establish general intelligence or fully autonomous business operations. The current system has meaningful deterministic capabilities and bounded model-assisted interpretation. Persistent integrations, broad autonomous execution and independently verified business outcomes must not be claimed unless they are implemented and tested.

## Research integrity

Vishn AI does not treat product documentation, design hypotheses, generated text or unvalidated experiments as research findings. A research publication should state:

- The question and prior assumptions.
- The method, implementation and experimental conditions.
- Data provenance and evaluation criteria.
- Results, uncertainty and failure cases.
- Reproducibility information where possible.
- What the evidence does—and does not—support.

The research section is a record of actual work, not a catalogue of invented breakthroughs.

## Runtime overview

- **Cloudflare Pages advanced-mode Worker:** `_worker.js` serves static assets and routes application APIs.
- **Supabase:** organisation-scoped application data, authentication, row-level security, orchestration functions and scheduled database work.
- **Workers AI:** optional bounded interpretation and specialist inference. It is an inference dependency, not the source of the system's domain logic.
- **Tauri 2:** desktop shell for the hosted workspace. It requires network access and does not claim offline data storage.

## Development

Requirements: Node.js 20 or later and npm.

```bash
npm install
npm run check
npm test
npm run build
```

The React site can be built separately with `npm run build:react`.

## Security and deployment

Never commit credentials, service-role keys, private tokens or customer data. Configure secrets and bindings in the relevant Cloudflare and Supabase environments. Review migrations and access policies before applying them to production. A successful build is not proof of production readiness; deployment, authentication, tenant isolation and critical workflows require live verification.

## Project status

This repository is an evolving engineering system. Consult the architecture, product, security and deployment documents for component-level status. Treat explicit limitations and test results as authoritative over aspirational descriptions.

---

**Vishn AI**  
Intelligence research. Systems engineering. Verifiable work.
