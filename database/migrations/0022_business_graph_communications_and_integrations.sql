create table if not exists public.integration_connections (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 provider text not null check(provider in('google_workspace','microsoft_365','hubspot','salesforce','slack','notion','drive','dropbox','custom')),
 status text not null default 'disconnected' check(status in('disconnected','pending','connected','degraded','revoked')),
 external_account_id text,
 external_account_label text,
 scopes text[] not null default '{}',
 credential_reference text,
 sync_cursor text,
 last_synced_at timestamptz,
 last_error text,
 metadata jsonb not null default '{}',
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(organization_id,id),
 unique(organization_id,provider,external_account_id)
);
create index if not exists integration_connections_org_status_idx on public.integration_connections(organization_id,status);

create table if not exists public.communications (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 client_id uuid,
 project_id uuid,
 opportunity_id uuid,
 integration_connection_id uuid,
 provider text not null default 'manual',
 external_id text,
 channel text not null check(channel in('email','calendar','message','call','meeting','note','other')),
 direction text not null default 'internal' check(direction in('inbound','outbound','internal')),
 subject text,
 content text,
 sender text,
 recipients text[] not null default '{}',
 occurred_at timestamptz not null default now(),
 metadata jsonb not null default '{}',
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 constraint communications_client_same_org_fkey foreign key(organization_id,client_id) references public.clients(organization_id,id) on delete restrict,
 constraint communications_project_same_org_fkey foreign key(organization_id,project_id) references public.projects(organization_id,id) on delete restrict,
 constraint communications_opportunity_same_org_fkey foreign key(organization_id,opportunity_id) references public.opportunities(organization_id,id) on delete restrict,
 constraint communications_connection_same_org_fkey foreign key(organization_id,integration_connection_id) references public.integration_connections(organization_id,id) on delete set null
);
create unique index if not exists communications_external_id_idx on public.communications(organization_id,provider,external_id) where external_id is not null;
create index if not exists communications_org_occurred_idx on public.communications(organization_id,occurred_at desc);
create index if not exists communications_client_occurred_idx on public.communications(organization_id,client_id,occurred_at desc) where client_id is not null;
create index if not exists communications_project_occurred_idx on public.communications(organization_id,project_id,occurred_at desc) where project_id is not null;

create table if not exists public.external_signals (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 integration_connection_id uuid,
 provider text not null,
 external_id text not null,
 signal_type text not null,
 source_entity_type text,
 source_entity_id uuid,
 payload jsonb not null default '{}',
 occurred_at timestamptz,
 received_at timestamptz not null default now(),
 idempotency_key text not null,
 constraint external_signals_connection_same_org_fkey foreign key(organization_id,integration_connection_id) references public.integration_connections(organization_id,id) on delete set null,
 unique(organization_id,idempotency_key)
);
create index if not exists external_signals_org_received_idx on public.external_signals(organization_id,received_at desc);
create index if not exists external_signals_provider_external_idx on public.external_signals(organization_id,provider,external_id);

alter table public.integration_connections enable row level security;
alter table public.communications enable row level security;
alter table public.external_signals enable row level security;

create policy "members read integration connections" on public.integration_connections for select using(private.is_org_member(organization_id));
create policy "admins manage integration connections" on public.integration_connections for all using(exists(select 1 from public.organization_members m where m.organization_id=integration_connections.organization_id and m.user_id=(select auth.uid()) and m.role in('owner','admin'))) with check(exists(select 1 from public.organization_members m where m.organization_id=integration_connections.organization_id and m.user_id=(select auth.uid()) and m.role in('owner','admin')));

create policy "members read communications" on public.communications for select using(private.is_org_member(organization_id));
create policy "members create communications" on public.communications for insert with check(private.is_org_member(organization_id) and (created_by is null or created_by=(select auth.uid())));
create policy "members update communications" on public.communications for update using(private.is_org_member(organization_id)) with check(private.is_org_member(organization_id));
create policy "admins delete communications" on public.communications for delete using(exists(select 1 from public.organization_members m where m.organization_id=communications.organization_id and m.user_id=(select auth.uid()) and m.role in('owner','admin')));

create policy "members read external signals" on public.external_signals for select using(private.is_org_member(organization_id));

grant select,insert,update,delete on public.integration_connections to authenticated;
grant select,insert,update,delete on public.communications to authenticated;
grant select on public.external_signals to authenticated;
grant all on public.integration_connections,public.communications,public.external_signals to service_role;
