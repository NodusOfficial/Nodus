# Vishn AI

Vishn AI researches and builds model-independent intelligence systems for business operations. The first product, **Vishn Operations**, combines a browser-local business-record workbench with a deterministic multi-agent orchestration runtime.

## Product

Open the workbench at /assurance or run the coordinated synthetic demonstration at /agent.

Vishn Operations accepts CSV exports for leads, invoices, payments, contracts and commitments. Four deterministic specialists inspect bounded parts of the business record:

- Receivables and payment integrity.
- Pipeline completeness and follow-through.
- Commitment and contract-renewal monitoring.
- Opportunity prioritisation using explicit urgency and completeness signals.

A central supervisor resolves source references, discards unsupported findings, ranks retained work and prepares a coordinated brief plus specialist work products.

The public workbench reads imported files locally in the browser. It does not transmit file contents to Vishn AI or an external model provider. The deployment has no Workers AI binding, and legacy model-dependent endpoints return HTTP 410 before inference. It does not mutate records, initiate payments or contact customers. All proposed actions require human review.

See docs/PRODUCT_BOUNDARIES.md for exact limits and docs/MODEL_INDEPENDENCE.md for the current intelligence architecture and model-independence boundary.

## Research

The research section publishes implementation records and open questions:

- Research Note 001: Commercial assurance without a language model.
- Research Note 002: Coordinating specialist work without a language model.

These are engineering research notes, not peer-reviewed claims of novelty. Neither establishes live-customer accuracy, economic impact or superiority over human or model-assisted baselines.

Research index: /research  
Research principles: research/README.md

## Architecture

- engine/commercial-assurance.js — deterministic invoice, payment, renewal and commitment checks.
- engine/independent-orchestrator.js — four parallel specialists and a source-reference supervisor.
- engine/csv.js — strict local CSV parser with header normalisation and malformed-input checks.
- assurance.html / assurance.js — local product workbench.
- agent.html / agent.js — coordinated synthetic demonstration.
- research.html — research index; research-assurance.html and research-orchestration.html — technical notes.
- scripts/build-worker.mjs — embeds the public site and product assets in the Cloudflare Pages Worker.

## Development

Requirements: Node.js 22 or later.

    npm install
    npm test
    npm run check
    npm run build

The browser workbench can be served locally at /assurance.html from a static server. It imports the deterministic engine modules directly and requires no model-provider credentials.

## Research and product integrity

We distinguish implementation evidence from scientific novelty, synthetic demonstrations from customer evidence, detected exceptions from confirmed losses, proposed actions from executed actions, and operator-reported outcomes from independently verified outcomes.

No performance, accuracy, speed, revenue-impact or novelty claim should be published until the method, dataset provenance and results can be inspected.
