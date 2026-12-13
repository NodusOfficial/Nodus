# NODUS pitch demonstration

## Public demonstration

Open `/demo.html` and select **Run analysis**. The demonstration uses an illustrative service business called Northstar Studio. It does not use customer data or write to a customer workspace.

The page shows:
- Nine specialist agents, each with a distinct operating objective.
- One centrally assigned micro-task per specialist, including its permitted input collections.
- Execution status, output fingerprint and generated finding count.
- Independent evidence verification and supervisory challenge.
- Findings released only when the cycle's delivery gate passes.

The 11 systems shown are nine specialists, the evidence verifier and central supervisory intelligence. Workers AI is used for bounded model-assisted specialist reasoning and supervisory review when available. Deterministic rules remain the fallback. Priority scores are prioritisation signals, not probabilities or promised outcomes.

## Suggested three-minute walkthrough

1. **Start with the operating problem.** Explain that NODUS looks across clients, opportunities, projects, tasks and recorded conversations to identify what needs attention.
2. **Run the public analysis.** Let the nine specialists execute. Show that each receives a bounded assignment rather than a generic prompt.
3. **Open task accountability.** Pick one specialist and show its objective, permitted inputs, execution receipt, evidence check and cross-check.
4. **Inspect a finding.** Open its evidence and point to the exact source fields behind the recommendation.
5. **Explain the delivery gate.** Unsupported, incomplete or stale findings are withheld rather than shown as verified.
6. **Move to the private workspace.** Explain that a customer maintains their own business memory and receives recommendations from their own records.

## Customer onboarding

1. A prospect submits the access request form.
2. The operator reviews the request at `/ops/`.
3. The operator issues an invitation or approves the request.
4. The prospect receives a single-use activation link, creates a password and activates a private workspace.
5. The customer adds business context, clients, opportunities, projects, tasks, conversations and text documents.
6. New or changed records enqueue a background intelligence cycle. The customer can also run a cycle manually.
7. The customer reviews evidence-backed recommendations and records feedback.

## Release boundaries to state plainly

- The public demo uses illustrative records.
- Customer workspaces are invitation-only and access is manually approved.
- The current release stores text documents; binary uploads and external-drive sync are not enabled.
- No email, WhatsApp, CRM or calendar integrations are enabled in this release.
- NODUS recommends and tracks actions; it does not autonomously send messages or modify external systems.
- Background analysis is event-triggered by workspace changes. A scheduled daily monitoring worker is not enabled.
- Payment checkout is not integrated. Access is manually activated after the commercial arrangement is handled outside the product.

Do not present any of these future capabilities as live.


## Turning intelligence into tracked work

From a verified recommendation, select **Create tracked task**. NODUS creates one workspace-scoped task containing the recommendation, rationale, proposed next action, evidence snapshot and source reference. The operation is idempotent: repeating it returns the existing task rather than creating duplicates. The task appears in **Tasks**, where the customer can assign an owner and update its status. This is an internal NODUS workspace action; it does not send an email, message or write to a third-party system.
