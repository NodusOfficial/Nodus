# Vishn AI

Vishn AI researches and builds model-independent intelligence systems for business operations. Its first product is **Vishn Operations**, beginning with a Commercial Assurance workbench for financial and operational records.

The product reads invoice, payment, contract and commitment CSV exports locally in the browser. A deterministic domain engine identifies exceptions, task-specific specialists receive bounded findings, and a separate verifier distinguishes checked source references from evidence that remains unavailable.

## Current product

Open the Commercial Assurance workbench at /assurance.

- Import CSV exports for invoices, payments, contracts and commitments.
- Detect overdue receivables net of supplied matched payments.
- Identify unallocated receipts, payment excess and candidate duplicate invoices.
- Identify contract renewal windows and overdue commitments.
- Route findings to receivables, reconciliation, renewals and commitments specialists.
- Verify source-record references and mark missing external evidence as needing review.
- Export a structured JSON report.

The workbench processes imported files locally. It does not send file contents to Vishn AI or an external model provider. It does not change source records, initiate payments, contact customers, authenticate source documents or provide an audit opinion.

See docs/PRODUCT_BOUNDARIES.md for exact limitations.

## Research

The initial research programme is AI systems for business operations. Experiment 001 investigates whether specialist routing and a separate evidence-verification pass improve traceability while holding the underlying detection engine constant.

- Research mission and principles: research/README.md
- Experiment 001 protocol: research/experiments/001-specialist-routing/protocol.md

The protocol is registered; results are pending. Synthetic unit-test fixtures are not evidence of real-world accuracy, commercial impact or scientific novelty. Results will be published only after reproducible execution and review.

## Architecture

- engine/commercial-assurance.js — deterministic financial and operational exception detection.
- engine/operations-intelligence.js — category-routed specialist agents and evidence verification.
- engine/csv.js — strict local CSV parser.
- assurance.html / assurance.js — working browser-local product interface.
- research/ — research programmes, protocols and experiment records.
- scripts/build-worker.mjs — embeds public site and product assets in the Cloudflare Pages Worker.

## Development

Requirements: Node.js 22 or later.

    npm install
    npm test
    npm run check
    npm run build

The workbench can be served locally at /assurance.html from a static server. It imports model-independent engine modules directly and requires no model-provider credentials.

## Research and product integrity

We do not describe a method as novel merely because it is new to this repository. We do not report synthetic examples as customer results. We distinguish detected exceptions from confirmed business losses, proposed actions from executed actions, and operator-reported outcomes from independently verified outcomes.

Every research claim must be reproducible from the associated source, protocol and test records.
