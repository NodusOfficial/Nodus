create table if not exists public.operational_briefing_analyses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  briefing_id uuid not null references public.operational_briefings(id) on delete cascade,
  analysis_version text not null default '1.0.0',
  model text not null,
  analysis jsonb not null,
  source_refs jsonb not null default '[]'::jsonb,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (organization_id, briefing_id, analysis_version)
);

create index if not exists operational_briefing_analyses_org_created_idx
  on public.operational_briefing_analyses (organization_id, created_at desc);

alter table public.operational_briefing_analyses enable row level security;

drop policy if exists "members read briefing analyses" on public.operational_briefing_analyses;
create policy "members read briefing analyses"
  on public.operational_briefing_analyses
  for select to authenticated
  using (private.is_org_member(organization_id));

drop policy if exists "members create briefing analyses" on public.operational_briefing_analyses;
create policy "members create briefing analyses"
  on public.operational_briefing_analyses
  for insert to authenticated
  with check (
    private.is_org_member(organization_id)
    and created_by = (select auth.uid())
    and exists (
      select 1 from public.operational_briefings b
      where b.id = briefing_id
        and b.organization_id = operational_briefing_analyses.organization_id
    )
  );

grant select, insert on public.operational_briefing_analyses to authenticated;
