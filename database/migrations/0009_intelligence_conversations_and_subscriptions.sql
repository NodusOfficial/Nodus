-- Central Intelligence conversations and provider-backed subscription records.
-- All customer data is organization-scoped. Only trusted server routes write assistant messages and billing events.

create table if not exists public.intelligence_conversations (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 created_by uuid references public.users(id) on delete set null,
 title text not null default 'Conversation' check(length(title) between 1 and 120),
 status text not null default 'open' check(status in('open','archived')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists intelligence_conversations_org_updated_idx
 on public.intelligence_conversations(organization_id,updated_at desc);

create table if not exists public.intelligence_messages (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 conversation_id uuid not null references public.intelligence_conversations(id) on delete cascade,
 user_id uuid references public.users(id) on delete set null,
 role text not null check(role in('user','assistant','system')),
 content text not null check(length(trim(content)) between 1 and 8000),
 work_request_id uuid references public.work_requests(id) on delete set null,
 metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create index if not exists intelligence_messages_conversation_idx
 on public.intelligence_messages(conversation_id,created_at asc);
create index if not exists intelligence_messages_org_created_idx
 on public.intelligence_messages(organization_id,created_at desc);

alter table public.intelligence_conversations enable row level security;
alter table public.intelligence_messages enable row level security;

create policy "members read intelligence conversations"
 on public.intelligence_conversations for select
 using(private.is_org_member(organization_id));
create policy "members create intelligence conversations"
 on public.intelligence_conversations for insert
 with check(private.is_org_member(organization_id) and created_by=auth.uid());
create policy "members update intelligence conversations"
 on public.intelligence_conversations for update
 using(private.is_org_member(organization_id))
 with check(private.is_org_member(organization_id));
create policy "members read intelligence messages"
 on public.intelligence_messages for select
 using(private.is_org_member(organization_id));

grant select,insert,update on public.intelligence_conversations to authenticated;
grant select on public.intelligence_messages to authenticated;
grant all on public.intelligence_conversations,public.intelligence_messages to service_role;

create table if not exists public.billing_subscriptions (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 provider text not null check(provider in('paypal')),
 provider_subscription_id text not null unique,
 provider_plan_id text not null,
 plan text not null check(plan in('starter','growth')),
 status text not null check(status in('approval_pending','active','suspended','cancelled','expired','payment_failed')),
 amount numeric(12,2) not null check(amount>0),
 currency text not null default 'USD' check(currency='USD'),
 current_period_start timestamptz,
 current_period_end timestamptz,
 cancel_at_period_end boolean not null default false,
 last_payment_at timestamptz,
 provider_payload jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists billing_subscriptions_org_status_idx
 on public.billing_subscriptions(organization_id,status,updated_at desc);
alter table public.billing_subscriptions enable row level security;
create policy "members read workspace subscription"
 on public.billing_subscriptions for select
 using(private.is_org_member(organization_id));
grant select on public.billing_subscriptions to authenticated;
grant all on public.billing_subscriptions to service_role;

create table if not exists public.billing_webhook_events (
 id uuid primary key default gen_random_uuid(),
 provider text not null check(provider in('paypal')),
 provider_event_id text not null,
 event_type text not null,
 processed_at timestamptz,
 processing_error text,
 payload jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 unique(provider,provider_event_id)
);
alter table public.billing_webhook_events enable row level security;
revoke all on public.billing_webhook_events from anon,authenticated;
grant all on public.billing_webhook_events to service_role;
