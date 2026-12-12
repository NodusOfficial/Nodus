# NODUS inbound revenue engine

**Operating principle:** acquire customers through discoverable product value. Do not depend on unsolicited cold outreach.

**Status:** acquisition system built in its first usable form; demand and conversion are not yet proven.

## 1. Beachhead market hypothesis

Start with English-speaking B2B distributors and wholesalers that have:
- A multi-stage sales process with repeat accounts, quotations and follow-up cycles.
- Several people handling accounts or opportunities.
- Pipeline records spread across spreadsheets or a CRM.
- A recurring management burden from stale opportunities, missing next steps and unclear ownership.

Secondary segments are professional services firms and founder-led B2B teams. These are hypotheses, not validated customer segments. The first paid pilots should determine which segment has the strongest pain, fastest onboarding and highest retention.

Do not target every small business. NODUS is not a general-purpose chatbot, marketing agency or replacement CRM.

## 2. The offer

**Entry:** free pipeline hygiene assessment. It uses aggregate counts in the browser; no CRM credentials or customer records are required.

**Conversion:** visitors can submit a commercial enquiry or choose a 30-day workspace plan at `/billing.html`. The contact form writes to the founder lead pipeline. Payment uses a configured PayPal.Me URL and a submitted transaction reference; the operator manually verifies payer and amount before granting a 30-day entitlement. PayPal API checkout and automatic subscriptions are not enabled.

**Pilot delivery:** define one workflow and baseline before access is granted. The initial service can include:
1. A baseline review of authorised pipeline data.
2. A prioritised list of overdue follow-ups, stale opportunities and missing next steps.
3. Workspace-scoped internal tasks and evidence-linked recommendations.
4. A weekly operating brief and exception review.
5. A close-out report comparing the agreed baseline with the observed operating measures.

The current agent can analyse entitled workspaces, create internal follow-up tasks and persist run reports. It does not send customer communications, write to external CRMs, close deals or guarantee revenue. Human-assisted work must be identified as such in the pilot scope.

## 3. Commercial engagement and access

NODUS publishes Starter ($299), Growth ($399) and Scale ($499) 30-day plans. The customer pays through the configured PayPal.Me link and submits the payer email, plan and transaction reference. The operator matches the transaction in PayPal activity and verifies it in `/customers.html`, creating a 30-day entitlement. Only then is the private `NODUS_ACCESS_CODE` shared; the customer activates with the same email at `/customer.html`. Renewal is manual.

The code is a bearer credential, not proof of payment. Distribution must remain limited to confirmed clients. Rotate the Cloudflare secret if it is exposed. The founder can suspend or close a customer's workspace. Service period, deliverables, renewal and support terms are agreed in writing outside the application.


## 4. Inbound acquisition system

### Search demand

Build topic clusters around specific commercial problems:
- B2B sales pipeline management.
- Sales follow-up management.
- Distributor and wholesaler sales operations.
- Pipeline hygiene and stale opportunity review.
- Sales management for founder-led B2B teams.

Every page must answer a real buyer question, show a practical method, state product boundaries and link to the free assessment or scoped pilot form. Avoid thin keyword pages, copied competitor language and invented statistics.

### Useful public assets

Current entry points:
- Homepage: /
- Free aggregate assessment: /assessment.html
- Pilot enquiry: /contact.html
- Pipeline hygiene field guide: /insights/pipeline-hygiene.html
- Agent, architecture and trust explanations: /agent.html, /architecture.html, /trust.html

Next content assets should be evidence-led guides for distributor pipeline reviews, quote follow-up discipline, and sales handoff ownership. Publish only when each article adds a distinct framework or usable template.

### Distribution without cold outreach

- Publish useful material on the company site and make it easy to share.
- Repurpose each guide into short educational posts from the NODUS company account.
- Participate in relevant business communities by answering questions and linking only when the resource directly helps.
- Seek opt-in directory listings, integrations and partner referrals.
- Encourage satisfied pilot customers to refer peers; request permission before publishing any testimonial or case study.
- Do not buy traffic until conversion and delivery economics are understood.

Inbound does not mean passive. Search discovery, content distribution, technical SEO and response speed require consistent work. It also does not guarantee an immediate flow of customers.

## 5. Conversion and qualification

The intended funnel is:

Search or shared resource → useful guide → free assessment → pilot enquiry → scoped review → paid pilot → verified delivery → renewal

A lead is qualified only when:
- The business has a real multi-step sales process.
- The problem occurs often enough to justify a paid workflow.
- A responsible business contact can define the baseline and approve data access.
- The first pilot can be delivered with current product capabilities.
- The buyer understands the human-approval boundary.

Respond to submitted enquiries promptly through the founder pipeline. Do not claim that the agent has contacted a prospect; the enquiry is a lead for human review.

## 6. Revenue and retention dashboard

Track these measures weekly:
- Search impressions and clicks by high-intent topic.
- Organic visits to assessment and pilot pages.
- Assessment completions.
- Enquiries received and qualified.
- Scoped pilot conversations and paid pilots.
- Cash received and independently verified.
- Active paid workspaces and entitlements.
- Time to first useful output.
- Agent run success, exceptions and human review time.
- 30-day renewal, churn and expansion.
- Delivery cost and gross margin per customer.

Do not count page views, form submissions, unsigned proposals or unverified payment references as revenue.

## 7. Commercial milestones

1. Verify the production enquiry form writes to the founder pipeline and that an authorised operator can respond.
2. Complete legal, privacy, security and support acceptance for the actual contracting entity.
3. Complete payment-provider sandbox tests, then have the authorised adult account operator configure and verify live payments.
4. Deliver the first paid pilot and record its baseline, output, human effort and customer assessment.
5. Secure a renewal based on demonstrated recurring value.
6. Repeat the same acquisition and delivery process before expanding segments or increasing operating costs.

A successful deployment is not a paying customer. A paying customer is not recurring revenue until renewal is observed. Scale only after retention and delivery economics are measurable.
