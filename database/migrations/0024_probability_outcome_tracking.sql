create table if not exists public.probability_outcomes (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 probability_estimate_id uuid not null references public.entity_probability_estimates(id) on delete cascade,
 entity_type text not null check(entity_type in('client','project','task','opportunity')),
 entity_id uuid not null,
 metric text not null check(metric in('client_churn','project_delay','opportunity_conversion','task_completion')),
 predicted_probability numeric not null check(predicted_probability>=0 and predicted_probability<=1),
 observed_outcome boolean not null,
 brier_score numeric not null check(brier_score>=0 and brier_score<=1),
 evaluation_method text not null,
 source_status text,
 evaluated_at timestamptz not null default now(),
 created_at timestamptz not null default now(),
 unique(probability_estimate_id)
);
create index if not exists probability_outcomes_org_metric_idx on public.probability_outcomes(organization_id,metric,evaluated_at desc);
alter table public.probability_outcomes enable row level security;
create policy "members read probability outcomes" on public.probability_outcomes for select using(private.is_org_member(organization_id));
grant select on public.probability_outcomes to authenticated;
grant all on public.probability_outcomes to service_role;
