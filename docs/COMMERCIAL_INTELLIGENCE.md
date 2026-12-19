# Vishn AI Commercial Intelligence

## What it adds

`engine/commercial-intelligence.js` is a deterministic portfolio-diagnosis layer used by the live customer sales review. It complements (rather than replaces) the Business Twin and lead-level task proposer.

It identifies observable commercial execution friction across a workspace: overdue follow-ups, inactive opportunities, missing next steps, missing qualification context, unusable deal values and duplicate lead IDs. Each opportunity receives an explainable exposure score with component weights, finding codes and source-field references.

## Portfolio outputs

- Open pipeline value and flagged open pipeline value, grouped by ISO currency.
- Stage distribution as a point-in-time snapshot.
- Flagged opportunity count and rate.
- Overdue, stale and missing-next-step counts.
- Portfolio diagnostics only when the minimum sample size is met.
- A ranked opportunity queue with evidence and score decomposition.

## Why this is not a generic LLM agent

The system does not ask a language model to invent a sales strategy from a prompt. It constructs a tenant-scoped operational picture, applies reproducible rules to source records, exposes why an opportunity was prioritised, and preserves unknowns. Model-generated narrative remains advisory and cannot override deterministic evidence or permissions.

The score is an operational exposure ranking, not a probability of closing. Flagged pipeline value is not forecast revenue or guaranteed recoverable revenue. Stage counts are not conversion rates. No missing buyer intent, budget, authority, forecast, or outcome is imputed.

## Safety and execution boundary

This module is read-only. It does not contact buyers, mutate CRM stages, issue discounts, or close deals. Existing task creation remains internal and idempotent. External communication and other consequential actions require the separate approval, connector, provider-receipt and post-condition verification gates in the Agent Runtime Contract.

## Validation

Run `npm test` and `npm run check`. The dedicated tests cover evidence attribution, score decomposition, currency separation, administrative-vs-customer activity, small-sample suppression and invalid inputs.
