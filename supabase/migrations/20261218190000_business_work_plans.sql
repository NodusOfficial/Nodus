-- Durable, organisation-scoped work plans created by the independent NODUS planner.
create table if not exists public.business_work_plans (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 created_by uuid not null references auth.users(id) on delete restrict,
 objective text not null check (char_length(trim(objective)) between 8 and 5000),
 intent text not null check (char_length(intent) between 1 and 100),
 plan jsonb not null check (jsonb_typeof(plan)='object'),
 source_refs jsonb not null default '{}'::jsonb check (jsonb_typeof(source_refs)='object'),
 status text not null default 'draft' check (status in ('draft','accepted','in_progress','completed','rejected')),
 created_at timestamptz not null default now()
);
create index if not exists business_work_plans_org_created_idx
 on public.business_work_plans(organization_id,created_at desc);
alter table public.business_work_plans enable row level security;
drop policy if exists "members read business work plans" on public.business_work_plans;
create policy "members read business work plans" on public.business_work_plans
 for select to authenticated using (private.is_org_member(organization_id));
drop policy if exists "members create own business work plans" on public.business_work_plans;
create policy "members create own business work plans" on public.business_work_plans
 for insert to authenticated with check (
  private.is_org_member(organization_id) and created_by=auth.uid()
 );
grant select,insert on public.business_work_plans to authenticated;
revoke all on public.business_work_plans from anon,public;
