# Aurelis Control Plane inside NODUS

**Status:** First implementation slice on `aurelis-unification`. Apply D1 migration 0023 and deploy before using the API.

## Product boundary

Aurelis is the governance, policy-assessment and assurance subsystem of NODUS, not a second product. NODUS combines business reality (commitments, customers, opportunities, projects, revenue exposure, evidence and outcomes), intelligence (deterministic analysis, specialist interpretation and business memory), supervised execution, and the Aurelis control plane (identity-scoped policy, autonomy tiers, action assessment and audit events).

Operating loop: `Observe → Understand → Decide → Govern → Execute → Verify → Learn`.

## Implemented in this slice

- Deterministic assessment reuses the existing fail-closed L1/L2/L3 permission model.
- Unknown actions remain L3; a missing tenant policy defaults to `pause_all=1`.
- Authenticated customers can update their own policy.
- Action assessments persist with tenant-scoped idempotency keys.
- Policy changes and assessments create tenant-scoped audit events.
- The API exposes the workspace-scoped policy, proposals and events.
- This endpoint always reports `execution_status: not_executed`.
- Evidence references are stored but not authenticated or independently verified.

## API

All routes require the existing customer session bearer token. Workspace identity comes from the server-side session, never the request body.

- `GET /api/aurelis/control` — policy, recent proposals and audit events.
- `PATCH /api/aurelis/control/policy` — update kill switch, L2 allowlist, blocked actions and daily L2 limit.
- `POST /api/aurelis/control/evaluate` — assess and persist an action proposal; does not execute it.

Example request:

```json
{"action":{"type":"task.create","payload":{"title":"Review overdue commitment"}},"title":"Review overdue commitment","rationale":"A recorded commitment is past its deadline.","evidence_refs":["commitment:example-id"],"idempotency_key":"commitment-review:example-001"}
```

The evidence reference is illustrative. The endpoint does not claim it exists or is authentic.

## Data model

`schema/0023_aurelis_control_plane.sql` creates `aurelis_control_policies`, `aurelis_action_proposals` and `aurelis_control_events`. All records are scoped to `customer_workspaces` and cascade on workspace deletion.

## Not yet implemented

External CRM/email/calendar/cloud connectors; encrypted connector credential storage; runtime interception of every third-party tool call; full approval-to-execution state machine; external action adapters; provider receipts; post-condition verification; independent security review; production acceptance; and a customer-facing control interface.

Do not claim that NODUS can stop arbitrary third-party agents until their tool calls pass through an enforced gateway or provider-native control boundary. Recording a policy decision is not enforcement at the point of execution.

## Release procedure

1. Merge only after CI and code review pass.
2. Back up D1.
3. Apply migration 0023 using `wrangler.migrations.toml`.
4. Deploy the Pages Worker.
5. Test all three routes using two separate workspaces.
6. Verify tenant isolation and idempotency.
7. Keep external execution disabled until connector, approval, receipt and verification gates pass.
