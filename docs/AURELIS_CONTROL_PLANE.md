# Aurelis Control Plane inside SOVRETH

**Architecture:** Aurelis is the governance and assurance subsystem over the NODUS operating core.

## Unified product

SOVRETH combines:
- **Business reality:** commitments, customers, opportunities, projects, risks, evidence and outcomes.
- **NODUS intelligence:** deterministic analysis, specialist interpretation, business memory and prioritisation.
- **Execution:** proposed work, task orchestration, approvals and verified post-conditions.
- **Aurelis:** organisation-scoped policy, autonomy tiers, action assessment and audit history.

Operating loop: `Observe → Understand → Decide → Govern → Execute → Verify → Learn`.

## Working control-plane capabilities

- Uses the active Supabase authentication and `organization_members` model.
- Uses existing `private.is_org_member`, `private.is_org_editor` and `private.is_org_admin` authorization helpers.
- Owners and admins can change organisation autonomy policy.
- Members can assess action proposals; viewers can inspect control state only.
- Missing policy defaults to a paused, fail-closed state.
- Enumerated internal actions are L1; bounded allowlisted actions are L2; external and unknown actions are L3.
- L2 proposals require an explicit allowlist and a configured daily automatic-eligibility assessment budget.
- Every policy change and new assessment creates an organisation-scoped audit event.
- Idempotency keys prevent duplicate proposals and reject reuse with a different request.
- All proposals are recorded with `execution_status=not_executed`.
- Evidence references are stored but not authenticated by this control plane.

## RPC contract

- `get_aurelis_control_snapshot(p_organization_id)`
- `update_aurelis_control_policy(p_organization_id,p_pause_all,p_allowed_l2_actions,p_blocked_action_types,p_max_l2_per_day)`
- `assess_aurelis_action(p_organization_id,p_action_type,p_title,p_rationale,p_action_payload,p_evidence_refs,p_idempotency_key)`

The browser uses its existing Supabase session. Public RPC wrappers are SECURITY INVOKER. Private SECURITY DEFINER helpers check `auth.uid()` and organisation role before reading or writing. Direct client writes to control tables are not granted; RLS permits organisation members to read only their own records.

## Migration

`supabase/migrations/20261217161505_aurelis_control_plane.sql` and `supabase/migrations/20261217162000_aurelis_control_foreign_key_indexes.sql`.

The migration creates three RLS-protected tables, private role-checked functions, and authenticated SECURITY INVOKER RPC wrappers.

## Release boundary

This is a functioning governance and assessment layer, not complete autonomous control. It does not intercept arbitrary third-party agent calls, send external communications, write to external systems, or verify provider-side execution receipts. Those capabilities require provider integrations, approval flows, runtime enforcement and post-condition checks.

Never describe a policy assessment as an executed or verified action.
