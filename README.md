# NODUS

**The AI Operating Layer for Businesses.**

NODUS continuously understands business records, identifies opportunities and risks, recommends evidence-backed next actions, verifies findings and publishes a coherent operations feed. The first product is **NODUS Operator**, initially focused on recruitment agencies and small service businesses.

## Non-negotiable product rules
- Exactly five specialist agents: Memory, Opportunity, Risk, Recommendation and Verification.
- Central Intelligence is the supervisory orchestration system, not a sixth specialist.
- Agents are task-specific software systems with typed contracts and deterministic procedures, not customer-facing chatbots.
- No recommendation is published unless independent verification accepts its evidence.
- No external action is claimed unless a real integration executes it and records the result.
- Event-driven analysis and scheduled monitoring are both supported.
- Low-risk internal actions may run automatically only when explicitly enabled. Consequential actions require approval.

## Monorepo
- `apps/website`: public marketing site.
- `apps/dashboard`: authenticated workspace and Next.js API routes.
- `apps/api`: scheduled/internal API service.
- `packages/memory-engine`, `opportunity-engine`, `risk-engine`, `recommendation-engine`, `verification-engine`: the five specialist systems.
- `packages/orchestration-engine`: Central Intelligence, task assignment, dependency management and synthesis.
- `database`: Supabase PostgreSQL schema and migrations.
- `docs`: product, interface, architecture and agent contracts.

## Local setup
Use Node.js 20.11+ and pnpm 10+. Create a Supabase project, apply `database/migrations`, configure Auth redirect URLs, copy `.env.example` into each app as needed, run `pnpm install`, then start the website and dashboard separately. Secrets are never committed.

PayPal.me payments are manually verified. A PayPal.me link is not an automated subscription integration. Vercel, Supabase, OpenAI and PayPal settings must be configured in their own dashboards before production deployment.

## Trust contract
Confidence is an evidence-completeness score, not a calibrated probability of business success. Recommendations retain source IDs, source values, rule versions and verification outcomes. Failed or unsupported findings are withheld.
