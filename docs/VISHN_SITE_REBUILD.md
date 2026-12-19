# Vishn AI public website reconstruction

Date: 17 December 2026
Scope: complete public website replacement while preserving the authenticated workspace, access flow, API and business-intelligence runtime. This final branch is based on the latest main commit and retains concurrent intelligence-engine and scheduled-worker changes.

## Reference-site research

The reference sites were inspected directly. Their information architecture and product interactions informed the design decisions below. Their branding, copy, assets and page layouts were not copied.

### Anthropic — https://www.anthropic.com/
Observed: a mission-led editorial homepage; clear separation between company, research, policy and product; announcements and research are first-class destinations rather than buried feature cards.
Adaptation: lead with the business problem and product thesis; make the operating model, intelligence, trust and documentation distinct navigable pages.

### Claude — https://claude.com/
Observed: a broad but structured product navigation grouping products, capabilities, extensions, models, enterprise use cases, departments, industries, resources and pricing.
Adaptation: give Vishn AI distinct paths for the operating system, intelligence, work products, trust, documentation, customer access and engagement. Avoid a single long landing page that tries to explain everything at once.

### Linear — https://linear.app/
Observed: product UI is used to explain the product itself; the homepage demonstrates work context such as issues, projects, owners, status and documents. Its Intake → Plan → Build → Review sequence makes the operating process legible.
Adaptation: the Vishn AI homepage opens with an interactive Commitment Ledger rather than an abstract AI illustration. Rows can be filtered and inspected; each selected record shows why it matters and which source fields support it. The Vishn AI operating loop is Observe → Interpret → Coordinate → Verify.

### Emergent — https://emergent.sh/
Observed: the product story is reduced to a clear progression: Describe → Refine → Launch.
Adaptation: keep the Vishn AI operating progression understandable in four explicit stages. Do not force the product into an AI app-builder narrative.

### Spicrawl — https://spicrawl.com/
Observed: the homepage gives visitors a working entry point, then connects the API, CLI, SDK, MCP, integrations, docs, use cases, examples and pricing. The product is explained through working examples and discoverable capabilities, not only slogans.
Adaptation: provide a live synthetic specialist run on the homepage, an explicit current-scope documentation page and clear access/contact paths. The demo is labelled synthetic, calls the existing rate-limited endpoint and reports failure rather than inventing a result.

### Grok — https://grok.com/product/grok
Observed: distinct product surfaces (Chat, Teammates, Code, Calls and API) are demonstrated separately. Agent work is shown with permissions, handoff and approval states.
Adaptation: separate Vishn AI Intelligence, specialist workers, work products and customer workspace. State that current external actions remain under human control; do not claim autonomous capabilities that are not enabled.

### Vercel — https://vercel.com/
Observed: a clear platform taxonomy separates agent stack, core platform, tools, resources, customer paths and developer documentation. Platform capabilities are explained as connected layers.
Adaptation: explain Vishn AI as a connected system of business records, deterministic analysis, model interpretation, specialist work, verification, persistence and outcomes. Keep the deployment architecture on Cloudflare.

## Design decisions specific to Vishn AI

1. The product object is the Commitment Ledger. The primary visual is a record interface showing obligation, counterparty, owner, deadline and state. This communicates the actual product domain more clearly than a glowing orb, generic AI chat composer or abstract network diagram.
2. A real interaction comes before decorative motion. Homepage ledger filters and row inspection are functional. The live synthetic run invokes the existing public specialist endpoint. Navigation, mobile menu, page index and contact submission are functional.
3. The public story follows the product architecture. Product, Intelligence, Work Products, Documentation, Trust and Engagement each have a dedicated page and a shared navigation system.
4. No invented proof. The site contains no fabricated customer logos, testimonials, revenue metrics, uptime claims or live customer activity. Sample ledger rows are explicitly illustrative. The specialist demonstration uses synthetic inputs and discloses its limits.
5. No false autonomy. The Intelligence page describes persisted operator feedback as a review record, not automatic model training or priority adjustment. It does not claim autonomous code changes, model-weight updates or permission expansion.
6. The commercial flow matches the actual process. Prospects contact the team, agree scope and terms, arrange manual PayPal.Me payment and receive access after operator confirmation. No public tier prices or automated checkout are introduced.
7. The product remains intact. The rewrite changes the public website and public routes. It preserves access/authentication, the workspace, workspace JavaScript and CSS, the Supabase client, API routes, deterministic engines and scheduled worker.

## Implementation map

- index.html: complete new homepage, interactive ledger, live synthetic demonstration and operating story.
- nodus-site.css: new shared visual system, responsive layout, editorial page components, application-like ledger and motion accessibility.
- nodus-site.js: navigation, filters, record inspection, FAQ interaction, live synthetic demo and lead-intake submission.
- product.html: operating-system architecture.
- intelligence.html: deterministic analysis, bounded interpretation, worker routing, verification and controlled adaptation.
- product-assets.html: Commitment Ledger and persistent work-product catalogue.
- docs.html: current controlled-preview operating guide.
- trust.html: workspace scope, provenance, human authority and readiness limits.
- pricing.html: direct engagement and manual payment process.
- contact.html: real lead-intake form.
- scripts/build-worker.mjs: embeds the new shared assets and maps canonical routes while preserving authenticated workspace routes.
- tests/public-pages.test.js: acceptance checks for the new public experience and preserved workspace.

## Verification still required

- Run npm run build, npm run check, npm test and npm run test:demo on the completed branch.
- Inspect the branch preview in a real browser at desktop and mobile breakpoints.
- Test the ledger filters, selected-row detail, live synthetic run success/failure states and contact form.
- Verify direct navigation and refresh for every clean route.
- Test Supabase email-link authentication and the authenticated workspace after the public site changes.
- Confirm the Cloudflare Pages build command regenerates _worker.js from scripts/build-worker.mjs before deployment.
- Cloudflare Pages preview branch allowlisting now includes this rebuild branch; preview deployment must be checked before review.
- Do not merge or claim production deployment until these checks pass.
