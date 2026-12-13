# NODUS preview environment

The current customer-facing development branch is `release/first-customer-operator`. The earlier `rebuild/operational-intelligence-v1` branch remains available as a baseline.

- Pages project: `nodus-official`
- Preview branch: `release/first-customer-operator`
- Latest preview: https://a3356493.nodus-official.pages.dev
- Preview D1: `nodus-preview` (`e11bcda8-7b02-4d70-8e70-a0a346adc7e2`)
- Preview Workers AI binding: `AI`
- Production branch: `main`
- Production D1: `nodus-official`

The preview database contains the operational schema through migration `0026_recommendation_actions.sql`. This includes workspace identity and entitlements, business records, agent orchestration, recommendation feedback, event-triggered analysis, conversation/document memory, agent task accountability and idempotent recommendation-to-task actions.

## Scheduled analysis

The preview Worker `nodus-analysis-agent-preview` is deployed with the preview D1 and Workers AI bindings. Its cron trigger is `*/15 * * * *`; it selects only active, entitled workspaces whose previous analysis is at least 24 hours old, with a per-run cap of 50 workspaces.

Health: https://nodus-analysis-agent-preview.dhairytopia.workers.dev/health

The scheduled worker records orchestration, agent and micro-task receipts; rechecks source evidence before publication; and withholds findings when the delivery gate fails. Production scheduling is not enabled.

## Smoke-test order

1. Confirm the Pages preview health endpoint returns HTTP 200 and all readiness checks are true: `/api/health`.
2. Open `/demo.html` and run the illustrative analysis.
3. Activate a dedicated test workspace through the invitation flow.
4. Add a small set of representative clients, opportunities, projects, tasks and conversation records.
5. Run an intelligence cycle and inspect each specialist receipt and the source evidence.
6. Convert one verified recommendation into a tracked task. Confirm it appears in Tasks and that repeating the conversion does not create a duplicate.
7. Update a task or opportunity, then confirm a new event-triggered analysis cycle is queued.

Never use real customer records in preview.

## Production boundary

Production `main`, production D1, production Pages bindings, production admin credentials and production Worker scheduling have not been changed by this release branch. Do not promote this preview to production until the complete customer workflow has passed acceptance testing.
