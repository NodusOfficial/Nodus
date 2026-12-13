alter table public.organizations drop constraint if exists organizations_plan_check;
alter table public.organizations add constraint organizations_plan_check check(plan in('free','starter','growth'));
alter table public.organizations alter column plan set default 'free';
alter table public.organizations drop constraint if exists organizations_access_status_check;
alter table public.organizations add constraint organizations_access_status_check check(access_status in('free','pending_payment','active','suspended'));
alter table public.organizations alter column access_status set default 'free';

create table if not exists public.business_directives(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 created_by uuid references public.users(id) on delete set null,
 title text not null check(length(trim(title)) between 3 and 120),
 objective text not null check(length(trim(objective)) between 10 and 4000),
 status text not null default 'active' check(status in('active','paused','archived')),
 cadence text not null default 'event' check(cadence in('event','daily','weekly','manual')),
 priority text not null default 'normal' check(priority in('low','normal','high','critical')),
 constraints jsonb not null default '[]'::jsonb,
 success_criteria jsonb not null default '[]'::jsonb,
 last_run_at timestamptz,
 next_run_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists directives_org_status_idx on public.business_directives(organization_id,status,cadence);

create table if not exists public.work_requests(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 created_by uuid references public.users(id) on delete set null,
 directive_id uuid references public.business_directives(id) on delete set null,
 cycle_id uuid references public.orchestration_cycles(id) on delete set null,
 objective text not null check(length(trim(objective)) between 10 and 4000),
 request_type text not null default 'one_off' check(request_type in('one_off','directive_run')),
 status text not null default 'queued' check(status in('queued','planning','running','completed','partial','failed','needs_review')),
 access_mode text not null default 'free' check(access_mode in('free','advanced')),
 plan jsonb not null default '{}'::jsonb,
 result jsonb not null default '{}'::jsonb,
 work_units integer not null default 0 check(work_units>=0),
 error jsonb,
 created_at timestamptz not null default now(),
 started_at timestamptz,
 completed_at timestamptz
);
create index if not exists work_requests_org_created_idx on public.work_requests(organization_id,created_at desc);
create index if not exists work_requests_status_idx on public.work_requests(status,created_at);

create table if not exists public.work_feedback(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 work_request_id uuid not null references public.work_requests(id) on delete cascade,
 created_by uuid references public.users(id) on delete set null,
 feedback_type text not null check(feedback_type in('useful','not_useful','correction','priority_change')),
 message text,
 created_at timestamptz not null default now()
);
create index if not exists work_feedback_request_idx on public.work_feedback(work_request_id,created_at desc);

alter table public.business_directives enable row level security;
alter table public.work_requests enable row level security;
alter table public.work_feedback enable row level security;

create policy "members read directives" on public.business_directives for select using(private.is_org_member(organization_id));
create policy "members create directives" on public.business_directives for insert with check(private.is_org_member(organization_id) and created_by=auth.uid());
create policy "members update directives" on public.business_directives for update using(private.is_org_member(organization_id)) with check(private.is_org_member(organization_id));
create policy "members read work requests" on public.work_requests for select using(private.is_org_member(organization_id));
create policy "members read work feedback" on public.work_feedback for select using(private.is_org_member(organization_id));
create policy "members submit work feedback" on public.work_feedback for insert with check(private.is_org_member(organization_id) and created_by=auth.uid());

grant select,insert,update on public.business_directives to authenticated;
grant select on public.work_requests to authenticated;
grant select,insert on public.work_feedback to authenticated;
