# NODUS market demand and paid-offer research

**Prepared:** 17 December 2026  
**Decision:** Validate Revenue Pipeline Control first because it matches the current code. Keep AR/collections as the next market hypothesis because the cited willingness-to-pay signal is stronger, but do not claim NODUS can collect money.

## 1. What buyers say they will pay for

### SMB financial outcomes — Fiserv / Datos Insights (2026)
Survey: 1,014 US small-business financial decision-makers. Respondents were asked whether they would pay more for specific outcomes.

| Outcome | Would pay somewhat or significantly more |
|---|---:|
| Faster customer payment collection | 81% |
| Save 5+ hours of financial administration weekly | 83% |
| Avoid switching between platforms and logins | 79% |
| Instant visibility into cash across accounts | 76% |
| Reduce late vendor payments and penalties | 75% |
| Automated accounting reconciliation | 77% |

**Interpretation:** buyers value cash-flow outcomes and measurable time savings more clearly than generic AI.  
**Limit:** US stated-preference survey, not actual purchasing behaviour; it does not establish Indian SMB demand or a NODUS price.

Source: [Fiserv / Datos Insights — SMBs are Overwhelmingly Willing to Pay for Real Benefits (2026)](https://www.fiserv.com/content/dam/fiserv-ent/final-files/digital-graphics/fiserv-com-graphics/smb-2026-datos-survey-results.pdf).

### Accounts receivable — BillingPlatform (2025)
Survey: 104 finance leaders across nine industries; 82% were VP-level or above and most respondents represented companies above $100m revenue.
- 80% rated AR automation important, high priority or critical.
- 78% cited poor cash flow or high days-sales-outstanding as a major consequence of inefficient AR.
- Manual workflows were the top challenge across invoicing, collections, payments and reporting.
- 67% were evaluating AI for AR; 14% had deployed it.

**Interpretation:** collections prioritisation, invoice exceptions and cash conversion are credible budget areas.  
**Limit:** the sample skews toward large enterprises, not SMBs.

Source: [BillingPlatform — AR Automation Survey Report 2025](https://get.billingplatform.com/hubfs/White-Papers/AR%20Automation%20Survey%20Report%202025.pdf).

### Revenue operations — Salesloft (2026)
Survey: 500 US sales and revenue decision-makers.
- All respondents reported AI use somewhere in revenue operations, but only 20.6% called their AI strategy production-ready with measurable outcomes.
- 37.6% cited CRM updates as a frequent administrative bottleneck.
- 31.4% said manual CRM administration was the greatest barrier to pipeline generation.
- More than half said CRM loss-reason data was mostly subjective seller reporting.

**Interpretation:** the gap is reliable data, operational visibility and repeatable execution—not another AI chat window.  
**Limit:** vendor-sponsored, US-only research in a competitive category.

Source: [Salesloft — 2026 US Revenue Benchmark Report](https://www.salesloft.com/company/newsroom/salesloft-releases-2026-us-revenue-benchmark-report).

### Buying requirements — G2 (2026)
G2 buyer research reports 75% expect positive ROI within six months; 40% say evaluation is the longest buying stage; 84% consolidated at least three best-of-breed tools in the prior year; and nearly two-thirds cap agents at research or recommendations for now.

**Interpretation:** a new AI vendor needs short evaluation, transparent costs, proof and clear authority limits.

Source: [G2 — 2026 Buyer Behavior Report](https://sell.g2.com/2026-buyer-behavior-report).

### Desired AI use cases — 6sense (2026)
Automation (56%) and predictive analytics (55%) outrank chatbot use cases (45%) in the report's ranking.

Source: [6sense — 2026 Buyer Experience Report](https://6sense.com/buyer-experience-report-2026).

## 2. Product decision

| Offer | Demand signal | Current NODUS fit | Decision |
|---|---|---|---|
| Generic AI assistant | Weak differentiation | Stateless public micro-work | Do not lead with it |
| Generic autonomous agent | Interest, but trust/authority limits | Bounded specialist agents | Do not claim autonomous employee |
| Revenue Pipeline Control | CRM admin, stale records, missing next steps | CSV assessment, sales workspace, deterministic checks, internal tasks | **Validate first** |
| AR / collections automation | Strongest stated SMB willingness signal here | No verified invoice/payment workflow | **Research next; do not claim today** |
| Full business operating system | Broad ambition, high trust burden | Partial subsystems | Long-term vision, not first offer |

## 3. First buyer hypothesis

B2B distributors, wholesalers or manufacturers with repeat-account sales, multiple owners or handoffs, weekly pipeline reviews, and spreadsheets/CRM records with stale opportunities or unclear next steps.

**Economic buyer:** owner, commercial director, head of sales or revenue-operations lead.  
**Daily user:** sales manager or operator preparing the review.  
**Trigger:** missed follow-ups, ownerless opportunities, growing sales team, or hours spent reconciling CRM records.

**Job hired:** “Before the weekly review, show which records need attention, why, what evidence supports the finding, who owns the next step, and whether the internal action was completed.”

This is a hypothesis, not validated demand. NODUS has no established product-market fit from the cited research.

## 4. Paid pilot scope

- One business unit and one pipeline.
- One authorised, agreed data extract.
- Baseline: data quality, overdue follow-ups, stale records, missing owners/next steps, and pipeline value by currency.
- Prioritised, source-linked findings with visible reasons and heuristic limits.
- Internal action list and weekly review brief.
- Operator feedback: accepted, corrected, rejected, unresolved or completed.
- Close-out comparison using the same metric definitions.

### Acceptance tests
1. Imported record counts reconcile to the source.
2. Duplicates and invalid records are reported.
3. Different currencies are never summed.
4. Every factual finding links to a source record or row.
5. Staleness is labelled as a heuristic, not a prediction.
6. Each action has an owner or is explicitly unassigned.
7. Task creation is verified by reading persisted records back.
8. Operators can correct or reject findings.
9. Baseline and close-out metrics use identical definitions.
10. Failed and partial runs remain visible.

### Success measures
Agree the baseline first: share of opportunities with an owner and next step; count and age of overdue follow-ups; weekly review preparation time; operator-accepted finding rate; task completion rate; false-positive/correction rate; time to first useful finding.

Do not claim revenue uplift unless won revenue is recorded and attribution is defensible.

## 5. What NODUS must become

1. **Revenue Control Brief:** what changed, what is at risk, what needs action, and why.
2. **Pipeline Ledger:** source-linked records, owner, stage, next action, due date, value and currency.
3. **Exception Queue:** overdue follow-ups, stale records, missing owners/next steps, data defects and conflicts.
4. **Action Register:** owner, due date, evidence, status, reviewer and outcome.
5. **Outcome Review:** accepted/rejected findings, task completion, corrections and observed outcomes.
6. **Audit Trail:** source import, mapping, rule/model version, output, human decision and verification.

Deterministic calculations establish facts before AI interpretation. Recommendations need evidence, reason and confidence basis. Models must not invent interactions, owners, dates, payment states or revenue. “Done” means a verified state change, not a model's claim. Feedback and calibration are learning; do not call prompt edits foundation-model self-training.

## 6. Pricing and competitive reality

The cited studies show willingness to pay for outcomes, **not a NODUS price**. Do not publish a made-up subscription. Quote a fixed-scope pilot only after establishing record volume, data cleanup effort, review cadence, delivery hours, support/security needs, buyer-estimated cost of the problem, and infrastructure/model cost. Recurring pricing should cover the continuing review and support obligation.

Alternatives include CRM reporting/task features, revenue-operations platforms, spreadsheets/manual reviews, general AI assistants and consultants. NODUS cannot win by claiming “more AI.” It must prove source reconciliation, explainable exception rules, currency-safe calculations, verified task persistence and a weekly review that saves management effort. If the buyer already gets those outcomes from their CRM, NODUS has no reason to exist for that account.

Because the founder is a minor, an authorised adult/parent or guardian must handle contracts, payment, tax and customer-data obligations.

## 7. Validation gates

Conduct ten qualified buyer conversations. Ask to see the last real pipeline review; record pipeline volume, missed-follow-up pattern, current workaround, time cost, buyer role, data permissions, success metric and willingness to pay.

- **Continue:** three buyers independently describe the same expensive problem and one authorised buyer accepts a paid pilot.
- **Narrow/reposition:** buyers acknowledge the issue but will not pay, or existing CRM features solve it.
- **Research AR pivot:** multiple qualified finance buyers identify collections as the more expensive problem and can provide invoice/payment data through a reconcilable process.
- **Stop feature expansion:** no buyer commits to a measurable pilot after ten qualified conversations.

These are operating gates, not statistical proof of market size.

## 8. Build priorities

| Priority | Deliverable |
|---|---|
| P0 | Outcome-led homepage and browser-local pipeline assessment |
| P0 | End-to-end auth, tenant isolation, import reconciliation and task persistence tests |
| P1 | Revenue Control Brief and Exception Queue |
| P1 | Source-to-output audit trail and correction workflow |
| P1 | Weekly review generation from real workspace data |
| P2 | One CRM integration selected from pilot evidence |
| P2 | AR/collections only after invoice, payment and reconciliation foundations exist |

**Bottom line:** sell a verified operating outcome. Start with pipeline control because it matches the working code. Keep AR as the next research hypothesis because its willingness-to-pay signal is stronger, but it is a different product capability.
