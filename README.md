# Vishn AI

Vishn AI researches and builds model-independent intelligence systems for business operations. The initial product, **Vishn Operations**, analyses invoice, payment, contract and commitment records, routes detected exceptions to deterministic specialist modules, and checks the evidence behind each finding.

The public website is the company front door. The research section publishes programmes, hypotheses, protocols, experiments, code and results. The product is a working, bounded system rather than a simulated chatbot.

## Current product boundary

The browser-based Operations product:

- Detects overdue recorded receivables.
- Flags unmatched payments and potential duplicate billing.
- Identifies contract renewal windows and overdue commitments.
- Routes findings to receivables, reconciliation, renewals and commitments specialists.
- Checks evidence references against the supplied dataset.
- Imports JSON datasets or CSV exports.
- Exports a structured report.

The current release is an analysis and review-preparation system. It does not connect to accounting or banking systems automatically, change source records, initiate payments, contact customers, authenticate source documents or provide an audit opinion. Imported data is processed locally in the browser; the product path makes no external model calls.

See Product boundaries in docs/PRODUCT_BOUNDARIES.md.

## Research

The initial research programme is AI systems for business operations. The first registered study investigates specialist routing and evidence verification while holding the underlying detection engine constant.

- Research mission and principles: research/README.md
- Experiment 001 protocol: research/experiments/001-specialist-routing/protocol.md

The study protocol is registered, but results are pending. Synthetic unit-test fixtures are not evidence of real-world accuracy, commercial impact or scientific novelty. We will publish results only after reproducible execution and review.

## Architecture

- engine/commercial-assurance.js — deterministic financial and operational exception detection.
- engine/operations-intelligence.js — category-routed specialist agents and evidence verification.
- operations.html / operations.js — local browser product interface.
- sample-business.json — clearly synthetic demonstration dataset.
- research/ — research programmes, protocols and experiment records.
- scripts/build-worker.mjs — embeds the public site and product assets in the Cloudflare Pages Worker.

## Development

Requirements: Node.js 22 or later.

Install dependencies:

    npm install

Run the full test suite:

    npm test

Run syntax and interface checks:

    npm run check

Build the Cloudflare Worker asset manifest:

    npm run build

The browser product can be opened locally from a static server at /operations.html. It imports the model-independent engine modules directly and requires no model-provider credentials.

## Research and product integrity

We do not describe a method as novel merely because it is new to this repository. We do not report synthetic examples as customer results. We distinguish detected exceptions from confirmed business losses, proposed actions from executed actions, and operator-reported outcomes from independently verified outcomes.

Vishn AI's research claims must be reproducible from the associated source, protocol and test records.
