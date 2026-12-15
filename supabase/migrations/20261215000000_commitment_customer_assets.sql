-- NODUS customer-facing commitment assets.
-- Commitments are durable business obligations; evidence and outcomes are first-class records.

create table if not exists public.commitments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  client_id uuid,
  project_id uuid,
  opportunity_id uuid,
  title text not null check (length(trim(title)) between 2 and 180),
  description text not null default '',
  why_it_exists text not null default '',
  requested_by text not null default '',
  owner text not null default '',
  business_impact text not null default 'medium' check (business_impact in ('low','medium','high','critical')),
  impact_description text not null default '',
  value_amount numeric(14,2),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  deadline timestamptz,
  status text not null default 'active' check (status in ('open','in_progress','blocked','completed','verified','cancelled')),
  required_action text not null default '',
  outcome text not null default '',
  outcome_result text not null default '',
  revenue_impact text not null default '',
  completed_at timestamptz,
  verified_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,id),
  constraint commitments_client_same_org_fkey foreign key (organization_id,client_id) references public.clients(organization_id,id) on delete set null,
  constraint commitments_project_same_org_fkey foreign key (organization_id,project_id) references public.projects(organization_id,id) on delete set null,
  constraint commitments_opportunity_same_org_fkey foreign key (organization_id,opportunity_id) references public.opportunities(organization_id,id) on delete set null
);
create index if not exists commitments_org_status_deadline_idx on public.commitments(organization_id,status,deadline);
create index if not exists commitments_org_opportunity_idx on public.commitments(organization_id,opportunity_id);
create index if not exists commitments_org_impact_idx on public.commitments(organization_id,business_impact,updated_at desc);

create table if not exists public.commitment_evidence (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  commitment_id uuid not null,
  evidence_type text not null check (evidence_type in ('supporting','contradicting','change','completion','verification')),
  description text not null check (length(trim(description)) between 2 and 2000),
  source_label text not null default 'Operator entered',
  observed_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint commitment_evidence_same_org_fkey foreign key (organization_id,commitment_id) references public.commitments(organization_id,id) on delete cascade
);
create index if not exists commitment_evidence_org_commitment_idx on public.commitment_evidence(organization_id,commitment_id,observed_at desc);

create table if not exists public.commitment_outcomes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  commitment_id uuid not null,
  outcome text not null check (length(trim(outcome)) between 2 and 180),
  result text not null default '',
  revenue_impact text not null default '',
  value_amount numeric(14,2),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  evidence_note text not null default '',
  verification_status text not null default 'operator_recorded' check (verification_status in ('operator_recorded','verified','disputed')),
  occurred_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint commitment_outcomes_same_org_fkey foreign key (organization_id,commitment_id) references public.commitments(organization_id,id) on delete cascade
);
create index if not exists commitment_outcomes_org_commitment_idx on public.commitment_outcomes(organization_id,commitment_id,occurred_at desc);

alter table public.commitments enable row level security;
alter table public.commitment_evidence enable row level security;
alter table public.commitment_outcomes enable row level security;

create policy "members read commitments" on public.commitments for select to authenticated using (private.is_org_member(organization_id));
create policy "members create commitments" on public.commitments for insert to authenticated with check (private.is_org_member(organization_id) and created_by=(select auth.uid()));
create policy "members update commitments" on public.commitments for update to authenticated using (private.is_org_member(organization_id)) with check (private.is_org_member(organization_id));
create policy "members delete commitments" on public.commitments for delete to authenticated using (private.is_org_member(organization_id));

create policy "members read commitment evidence" on public.commitment_evidence for select to authenticated using (private.is_org_member(organization_id));
create policy "members add commitment evidence" on public.commitment_evidence for insert to authenticated with check (private.is_org_member(organization_id) and created_by=(select auth.uid()));

create policy "members read commitment outcomes" on public.commitment_outcomes for select to authenticated using (private.is_org_member(organization_id));
create policy "members add commitment outcomes" on public.commitment_outcomes for insert to authenticated with check (private.is_org_member(organization_id) and created_by=(select auth.uid()));

grant select,insert,update,delete on public.commitments to authenticated;
grant select,insert on public.commitment_evidence to authenticated;
grant select,insert on public.commitment_outcomes to authenticated;
