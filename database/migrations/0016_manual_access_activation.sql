alter table public.organizations drop constraint if exists organizations_plan_check;
alter table public.organizations add constraint organizations_plan_check check(plan in('free','manual','starter','growth'));

create table if not exists public.manual_access_activations (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null unique references public.organizations(id) on delete cascade,
 activated_by uuid references auth.users(id) on delete set null,
 code_version text not null default 'manual-v1',
 activated_at timestamptz not null default now()
);
alter table public.manual_access_activations enable row level security;
create policy "members read manual access activation"
 on public.manual_access_activations for select using(private.is_org_member(organization_id));
grant select on public.manual_access_activations to authenticated;
grant all on public.manual_access_activations to service_role;
