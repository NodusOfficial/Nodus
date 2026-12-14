alter table public.recommendations drop constraint if exists recommendations_status_check;
alter table public.recommendations add constraint recommendations_status_check
 check(status in('pending_verification','verified','published','accepted','rejected','ignored','completed','dismissed'));

create table if not exists public.recommendation_outcomes (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 recommendation_id uuid not null,
 created_by uuid references auth.users(id) on delete set null,
 outcome text not null check(outcome in('accepted','rejected','ignored','completed')),
 note text check(note is null or length(note)<=2000),
 created_at timestamptz not null default now(),
 constraint recommendation_outcomes_recommendation_same_org_fkey
  foreign key(organization_id,recommendation_id) references public.recommendations(organization_id,id) on delete cascade
);
create index if not exists recommendation_outcomes_org_created_idx
 on public.recommendation_outcomes(organization_id,created_at desc);
create index if not exists recommendation_outcomes_recommendation_created_idx
 on public.recommendation_outcomes(recommendation_id,created_at desc);
alter table public.recommendation_outcomes enable row level security;
create policy "members read recommendation outcomes"
 on public.recommendation_outcomes for select using(private.is_org_member(organization_id));
create policy "members record recommendation outcomes"
 on public.recommendation_outcomes for insert with check(private.is_org_member(organization_id) and created_by=(select auth.uid()));
grant select,insert on public.recommendation_outcomes to authenticated;
grant all on public.recommendation_outcomes to service_role;
