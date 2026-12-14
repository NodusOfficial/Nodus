create table if not exists public.entity_probability_estimates (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 cycle_id uuid not null references public.orchestration_cycles(id) on delete cascade,
 entity_type text not null check(entity_type in('client','project','task','opportunity')),
 entity_id uuid not null,
 metric text not null check(metric in('client_churn','project_delay','opportunity_conversion','relationship_strength','task_completion')),
 prior_probability numeric(6,5) not null check(prior_probability>0 and prior_probability<1),
 updated_probability numeric(6,5) not null check(updated_probability>0 and updated_probability<1),
 evidence jsonb not null default '[]'::jsonb,
 evidence_strength numeric(5,4) not null default 0 check(evidence_strength>=0 and evidence_strength<=1),
 model_version text not null,
 calibration_status text not null default 'heuristic_unvalidated' check(calibration_status in('heuristic_unvalidated','empirically_calibrated')),
 snapshot_hash text not null,
 created_at timestamptz not null default now(),
 unique(cycle_id,entity_type,entity_id,metric)
);
create index if not exists entity_probability_org_metric_created_idx
 on public.entity_probability_estimates(organization_id,metric,created_at desc);
create index if not exists entity_probability_org_entity_idx
 on public.entity_probability_estimates(organization_id,entity_type,entity_id,created_at desc);

create table if not exists public.business_health_snapshots (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 cycle_id uuid not null unique references public.orchestration_cycles(id) on delete cascade,
 overall_score smallint check(overall_score between 0 and 100),
 dimensions jsonb not null default '{}'::jsonb,
 probability_summary jsonb not null default '{}'::jsonb,
 model_version text not null,
 calibration_status text not null default 'heuristic_unvalidated' check(calibration_status in('heuristic_unvalidated','empirically_calibrated')),
 created_at timestamptz not null default now()
);
create index if not exists business_health_org_created_idx
 on public.business_health_snapshots(organization_id,created_at desc);

alter table public.entity_probability_estimates enable row level security;
alter table public.business_health_snapshots enable row level security;
create policy "members read entity probability estimates"
 on public.entity_probability_estimates for select
 using(private.is_org_member(organization_id));
create policy "members read business health snapshots"
 on public.business_health_snapshots for select
 using(private.is_org_member(organization_id));
grant select on public.entity_probability_estimates,public.business_health_snapshots to authenticated;
grant all on public.entity_probability_estimates,public.business_health_snapshots to service_role;
