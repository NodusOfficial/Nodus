# Vishn AI — commercial product and release contract

**Status:** Product scope and implementation acceptance contract  
**Product:** Vishn AI Business Execution & Assurance System  
**Initial market:** B2B agencies and managed-service providers

## 1. What Vishn AI sells

Vishn AI sells operational continuity for businesses with recurring client obligations and valuable work in flight.

It gives an owner or operations lead a reliable, evidence-linked view of:
- What the business has promised clients.
- Which revenue or delivery commitments are overdue, endangered or blocked.
- Why each item matters and what evidence supports the assessment.
- Who owns the next internal action.
- Which actions are authorised, awaiting approval, executed or verified.
- What changed after the action and whether the intended outcome occurred.

The buyer is not paying for another place to store tasks. The buyer is paying to reduce avoidable commitment failure and the cost of discovering it late.

## 2. Initial ideal customer profile

**Primary ICP:** A B2B agency or managed-service provider with recurring client accounts, multiple concurrent projects or retainers, a small operations leadership group, and commitments currently spread across spreadsheets, email, chat and project tools.

**Economic buyer:** Founder, managing director, COO or head of operations.

**Daily user:** Account lead, project/operations lead or the person responsible for client follow-through.

**Buying triggers:**
- Client deliverables or follow-ups are missed.
- Renewals and proposals are not owned consistently.
- Project delivery risk is discovered too late.
- Leadership cannot reconcile what was promised with what was completed.
- AI tools or staff can take actions, but the business cannot prove what was authorised or done.

**Disqualify for the first release:** Buyers who require autonomous email/WhatsApp sending, deep CRM/calendar integrations, automatic employee assignment, financial execution, regulatory certification or enterprise-wide AI-agent interception as a condition of purchase. Those are not current capabilities.

## 3. The core workflow

1. **Capture reality:** Import or enter authorised client, opportunity, project, commitment and task records. Record the source, actor and observation time.
2. **Connect obligations:** Link a commitment to its client, project or opportunity. Keep tasks separate from commitments: tasks are actions; commitments are the outcomes or obligations those actions serve.
3. **Detect exceptions:** Identify overdue, ownerless, blocked, stale or weakly evidenced commitments using deterministic rules.
4. **Explain impact:** Show recorded business value, deadline, affected client, supporting and contradicting evidence, missing information and why the item is prioritised. Unknown values remain unknown.
5. **Govern action:** Evaluate proposed actions against organisation policy and user authority. Show the exact action before approval.
6. **Execute within bounds:** The current executable action is creation of an internal task after explicit owner/admin approval. No external side effect is implied.
7. **Verify outcome:** Re-read the persisted result and required evidence. A task being created or marked complete is not proof that the client commitment was fulfilled.
8. **Learn carefully:** Capture accepted, rejected, ignored and completed recommendations. Calibration changes must be versioned, reviewed and reversible; feedback does not rewrite source facts.

## 4. One product, four integrated layers

| Layer | Customer-facing job | Existing foundation |
|---|---|---|
| Business Reality | Clients, opportunities, projects, commitments, risks and outcomes | Supabase workspace data model and commitment lifecycle |
| Vishn AI Intelligence | Deterministic prioritisation, business memory, operational assets and briefings | Intelligence cycle, evidence-linked assets, operational briefings |
| Execution | Internal work queue, proposals, approval and outcome capture | Tasks, recommendation outcomes and bounded L1 executor |
| Control & Assurance | Identity, policy, autonomy limits, action assessment and audit history | Former Aurelis control plane and /control workspace |

Control & Assurance is a subsystem of Vishn AI. Do not market, navigate or bill it as a second product.

## 5. Authority and execution policy

- **Observe:** Read authorised records and generate evidence-linked findings.
- **L1 — internal, human-approved:** Create an internal task only after explicit owner/admin approval and a fresh server-side policy check. This is the only action currently executable through the control plane.
- **L2 — bounded automation:** Actions may be assessed against an explicit allowlist and budget. Assessment does not mean execution. No L2 execution is available in this release.
- **L3 — external or unknown:** Block by default. This includes customer messages, external-system writes, payments and contractual actions.

Every consequential action needs tenant scope, authenticated actor, role check, policy decision, idempotency, audit event and observable result. Evidence references stored by the control plane are not independently authenticated by that subsystem. Never present them as verified source evidence.

## 6. What the first paid release must do

A customer must be able to:
- Sign in and access only their own organisation.
- Complete onboarding with a clear business profile and a usable initial dataset.
- Create, import, update and retrieve clients, opportunities, projects, commitments and tasks.
- Link a commitment to the relevant client/project/opportunity and record its owner, value, currency, deadline, status and evidence.
- See a populated Command Center with critical exceptions and next actions.
- Inspect the reason, evidence, confidence basis and unknowns behind material findings.
- Create an internal task from an approved proposal and see the task ID and audit event.
- Distinguish proposed, approved, executed, completed and verified states.
- Export supported workspace data and request account closure/deletion.
- Understand which integrations and actions are not supported.

## 7. Metrics customers can verify

Measure these from customer records, with a stated period and denominator:
- **Overdue commitment rate:** overdue open commitments / all open commitments with a valid due date.
- **Owner coverage:** open commitments with an accountable owner / all open commitments.
- **Next-action coverage:** open commitments with a recorded next action / all open commitments.
- **Evidence coverage:** material commitments with at least one attributable evidence record / all material commitments.
- **Time to detect:** elapsed time between a qualifying source event and Vishn AI surfacing the corresponding exception.
- **Time to resolve:** elapsed time from exception creation to a recorded and verified resolution.
- **Verified outcome rate:** commitments verified in the period / commitments completed in the period.

Do not claim revenue saved, revenue protected, churn prevented or productivity uplift unless the customer-specific attribution rule, baseline, evidence and measurement period support it. Missing denominators produce “Not available”, not zero.

## 8. Pilot offer and proof

Run a bounded, operator-assisted pilot with one team and one agreed workflow. Start with a minimised, authorised dataset. Record the baseline before activation. Review exceptions and internal actions weekly. At the end, compare the same operational measures and ask the buyer whether the result justifies continued use.

A pilot is successful only if:
1. The customer can identify a real recurring failure mode.
2. Vishn AI detects it from supplied records with traceable evidence.
3. The responsible person uses the queue to advance work.
4. Outcomes are recorded and verified under the agreed rules.
5. The buyer confirms that the measured improvement is worth paying to retain.

Do not fabricate customer logos, case studies, performance figures or ROI.

## 9. Architecture consolidation

The repository currently contains both a Cloudflare D1 customer-sales/workbench stack and a newer Supabase organisation/commitment/intelligence workspace. The product must not expose these as competing sources of truth.

Before expanding functionality:
- Map each customer-facing route to its owning application, API and database.
- Declare one canonical owner for each domain entity.
- Preserve existing customer data and entitlement history during migration.
- Avoid dual writes unless an explicit reconciliation contract exists.
- Make /feed, /commitments, /opportunities, /risks, /clients, /projects, /tasks, /memory, /insights and /control coherent routes into one workspace.
- Keep the public website, demo, customer onboarding and authenticated product aligned on one approved product identity.

Do not delete or migrate the legacy D1 data path until parity, export, rollback and tenant-isolation tests pass.

## 10. Release gates — no exceptions

### Product correctness
- [ ] A synthetic agency workspace can complete onboarding and populate the Command Center.
- [ ] A commitment can be created, linked, updated, completed and verified.
- [ ] Evidence provenance, missing data and contradictions are visible.
- [ ] Priority calculations are deterministic, versioned and tested.
- [ ] Recommendation feedback changes only the intended learning records.
- [ ] Control policy changes, action assessment and approved L1 execution work end to end.

### Security and reliability
- [ ] Adversarial two-organisation isolation tests pass against deployed services.
- [ ] Viewer/member/admin permissions are tested for every route and RPC.
- [ ] Idempotent retries cannot duplicate tasks or outcomes.
- [ ] Policy changes cannot race an approved execution.
- [ ] Export, deletion, backup restoration and recovery are exercised.
- [ ] Monitoring, alerting, incident ownership and support response are operational.
- [ ] Independent security review and customer data handling review are complete.

### Commercial readiness
- [ ] The public site and product UI use one approved brand and consistent product promise.
- [ ] The first customer onboarding path works without founder-only manual database intervention.
- [ ] The customer can understand limits, support ownership, data handling and cancellation.
- [ ] A real pilot measures baseline and post-activation outcomes.
- [ ] At least one customer pays and chooses to continue based on delivered value.

A passing unit-test suite, a successful deployment or an applied migration is necessary evidence, but none alone makes Vishn AI ready to sell.