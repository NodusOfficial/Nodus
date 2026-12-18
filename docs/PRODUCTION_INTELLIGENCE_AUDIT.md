# NODUS production intelligence audit

**Observed:** 17 December 2026. Read-only inspection of the connected Supabase project and repository default branch.

## Executive result

The deployed database contains the foundations of an operational intelligence system, but the observed production state does not yet demonstrate a live commitment operating loop or an active learning loop. The scheduled job definitions exist and are active, but scheduled analysis is disabled for the only observed organization. The only persisted orchestration cycle is a demo cycle.

## Observed data state

| Record family | Rows observed |
|---|---:|
| Organizations | 1 |
| Clients | 4 |
| Projects | 4 |
| Tasks | 8 |
| Opportunities | 4 |
| Events | 21 |
| Business-memory snapshots | 1 |
| Recommendations | 6 |
| Recommendation evidence | 6 |
| Operations feed | 6 |
| Commitments | 0 |
| Commitment evidence | 0 |
| Commitment outcomes | 0 |
| Operational assets | 0 |
| Recommendation feedback | 0 |
| Recommendation outcomes | 0 |
| Recommendation calibration runs | 0 |
| Operational-asset feedback | 0 |
| Operational-asset verifications | 0 |

The five recorded worker receipts belong to the single demo cycle. Their receipts identify deterministic workstreams, not independent autonomous AI agents.

## Runtime state

- The Supabase cron jobs for continuous intelligence, daily briefing, weekly briefing and monthly calibration are present and marked active.
- The only organization's scheduled_analysis_enabled setting is false. The continuous-intelligence dispatcher therefore skips that organization.
- The only persisted orchestration cycle observed is a completed demo cycle from 14 December 2026.
- The operational asset table is empty. The event-driven asset-generation RPC has not produced persisted assets in the observed project state.
- The commitment lifecycle tables exist, but contain no commitment, evidence or outcome records.
- Feedback and calibration tables exist, but contain no observations. There is no empirical basis from which to claim the live system has learned or calibrated itself.

## Security finding

Supabase security checks report that leaked-password protection is disabled. Enable it in Supabase Auth settings after reviewing the user impact and current authentication policy. This is a configuration change, not a code migration, and was not changed during this audit.

## Architecture decision

The active intelligence data path is Supabase-backed and uses public.commitments, public.commitment_evidence, public.commitment_outcomes, public.recommendations, public.recommendation_feedback, public.recommendation_outcomes, orchestration tables and public.operational_assets.

The D1 schema/0021_commitment_ledger.sql file uses customer_workspaces and is not the active Supabase commitment model. Do not apply it to production. Keep one canonical commitment system and complete its APIs and workspace integration rather than introducing a second ledger.

## Release blockers

1. Decide whether scheduled intelligence should be enabled for the current workspace. It is disabled in the observed production configuration; no setting was changed by this audit.
2. Run the authenticated signal-processing path and verify it creates a cycle, worker receipts and all five persistent assets for the intended organization.
3. Connect signal intake to commitment proposal capture. A user message must remain an unassessed signal until an operator or corroborating source accepts it as a commitment.
4. Complete the commitment create/read/update/evidence/outcome path in the actual Supabase model and expose it in the customer workspace.
5. Collect genuine recommendation feedback and verified outcomes before enabling or evaluating learning. Do not fabricate seed feedback.
6. Run monthly calibration only when sufficient outcome samples exist; report insufficient sample size otherwise.
7. Test two-organization isolation, RLS, role boundaries, lifecycle transitions, contradiction resolution, export/deletion and recovery.
8. Enable leaked-password protection and complete the remaining security review.
9. Run repository CI and a deployed synthetic customer journey. A cron job being marked active is not proof that the tenant is being processed.

## Changes made during this audit

No production data, database settings, credentials, scheduled jobs or deployment configuration were changed. A separate draft pull request adds an isolated bounded-learning engine contract for the legacy sales review path; it is not the production Supabase learning implementation and must not be treated as production activation.
