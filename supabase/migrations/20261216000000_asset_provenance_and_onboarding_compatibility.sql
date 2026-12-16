-- NODUS asset provenance, human verification history, and onboarding industry compatibility.
-- Additive only: preserves existing operational assets and intelligence functions.

create or replace function private.create_organization(
 p_name text,
 p_slug text,
 p_industry text default 'service_business'
) returns uuid
language plpgsql
security definer
set search_path to public
as $function$
declare new_org uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if length(trim(p_name))<2 or length(trim(p_name))>100 then raise exception 'Organization name must be 2 to 100 characters'; end if;
 if p_slug !~ '^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$' then raise exception 'Invalid organization slug'; end if;
 if p_industry not in ('recruitment','marketing_agency','web_agency','consulting','service_business','software_agency','recruitment_firm','consultancy','b2b_saas') then
  raise exception 'Unsupported industry';
 end if;
 insert into public.organizations(name,slug,industry) values(trim(p_name),p_slug,p_industry) returning id into new_org;
 insert into public.organization_members(organization_id,user_id,role) values(new_org,auth.uid(),'owner');
 insert into public.organization_settings(organization_id) values(new_org);
 insert into public.activity_logs(organization_id,actor_user_id,actor_type,action,entity_type,entity_id)
 values(new_org,auth.uid(),'user','organization_created','organization',new_org);
 return new_org;
end;
$function$;

alter table public.operational_assets
 add column if not exists created_by uuid references auth.users(id) on delete set null,
 add column if not exists updated_by uuid references auth.users(id) on delete set null,
 add column if not exists last_verified_at timestamptz,
 add column if not exists last_verified_by uuid references auth.users(id) on delete set null;

create table if not exists public.operational_asset_versions (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 asset_id uuid not null,
 asset_type text not null,
 version_no integer not null check (version_no > 0),
 change_type text not null check (change_type in ('created','updated','deleted')),
 snapshot jsonb not null,
 changed_by uuid references auth.users(id) on delete set null,
 actor_type text not null check (actor_type in ('user','system')),
 created_at timestamptz not null default now(),
 unique (organization_id,asset_id,version_no)
);
create index if not exists operational_asset_versions_lookup_idx
 on public.operational_asset_versions(organization_id,asset_id,version_no desc);
alter table public.operational_asset_versions enable row level security;
drop policy if exists "members read operational asset versions" on public.operational_asset_versions;
create policy "members read operational asset versions"
 on public.operational_asset_versions for select to authenticated
 using (private.is_org_member(organization_id));
grant select on public.operational_asset_versions to authenticated;

create table if not exists public.operational_asset_verifications (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 asset_id uuid not null,
 verdict text not null check (verdict in ('verified','disputed','needs_review')),
 note text not null check (length(trim(note)) between 2 and 2000),
 evidence_refs jsonb not null default '{}'::jsonb,
 created_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now()
);
create index if not exists operational_asset_verifications_lookup_idx
 on public.operational_asset_verifications(organization_id,asset_id,created_at desc);
alter table public.operational_asset_verifications enable row level security;
drop policy if exists "members read operational asset verifications" on public.operational_asset_verifications;
create policy "members read operational asset verifications"
 on public.operational_asset_verifications for select to authenticated
 using (private.is_org_member(organization_id));
grant select on public.operational_asset_verifications to authenticated;

create or replace function private.capture_operational_asset_version()
returns trigger
language plpgsql
security definer
set search_path to public,private
as $function$
declare
 v_org uuid;
 v_asset uuid;
 v_version integer;
 v_snapshot jsonb;
 v_change text;
 v_actor uuid := auth.uid();
begin
 if TG_OP='DELETE' then
  v_org:=old.organization_id; v_asset:=old.id; v_snapshot:=to_jsonb(old); v_change:='deleted';
 else
  v_org:=new.organization_id; v_asset:=new.id;
  if TG_OP='INSERT' then
   new.created_by:=coalesce(new.created_by,v_actor);
   new.updated_by:=coalesce(new.updated_by,v_actor);
   v_change:='created';
  else
   new.created_by:=coalesce(old.created_by,new.created_by);
   new.updated_by:=v_actor;
   v_change:='updated';
   if to_jsonb(new) is not distinct from to_jsonb(old) then return new; end if;
  end if;
  v_snapshot:=to_jsonb(new);
 end if;
 perform pg_advisory_xact_lock(hashtextextended(v_org::text||':'||v_asset::text,0));
 select coalesce(max(version_no),0)+1 into v_version
 from public.operational_asset_versions
 where organization_id=v_org and asset_id=v_asset;
 insert into public.operational_asset_versions(
  organization_id,asset_id,asset_type,version_no,change_type,snapshot,changed_by,actor_type
 ) values (
  v_org,v_asset,coalesce(v_snapshot->>'asset_type','unknown'),v_version,v_change,v_snapshot,v_actor,
  case when v_actor is null then 'system' else 'user' end
 );
 if TG_OP='DELETE' then return old; end if;
 return new;
end;
$function$;

drop trigger if exists operational_asset_version_capture on public.operational_assets;
create trigger operational_asset_version_capture
 before insert or update or delete on public.operational_assets
 for each row execute function private.capture_operational_asset_version();

create or replace function public.record_operational_asset_verification(
 p_organization_id uuid,
 p_asset_id uuid,
 p_verdict text,
 p_note text,
 p_evidence_refs jsonb default '{}'::jsonb
) returns uuid
language plpgsql
security definer
set search_path to public,private
as $function$
declare
 v_user uuid:=auth.uid();
 v_verification uuid;
begin
 if v_user is null or not private.is_org_member(p_organization_id) then
  raise exception 'Organization access denied';
 end if;
 if p_verdict not in ('verified','disputed','needs_review') then
  raise exception 'Unsupported verification verdict';
 end if;
 if length(trim(coalesce(p_note,'')))<2 or length(p_note)>2000 then
  raise exception 'A verification note between 2 and 2000 characters is required';
 end if;
 if not exists(select 1 from public.operational_assets where id=p_asset_id and organization_id=p_organization_id) then
  raise exception 'Operational asset not found';
 end if;
 insert into public.operational_asset_verifications(
  organization_id,asset_id,verdict,note,evidence_refs,created_by
 ) values (
  p_organization_id,p_asset_id,p_verdict,left(trim(p_note),2000),coalesce(p_evidence_refs,'{}'::jsonb),v_user
 ) returning id into v_verification;
 update public.operational_assets
 set last_verified_at=now(),last_verified_by=v_user
 where id=p_asset_id and organization_id=p_organization_id;
 return v_verification;
end;
$function$;

revoke all on function public.record_operational_asset_verification(uuid,uuid,text,text,jsonb) from public,anon;
grant execute on function public.record_operational_asset_verification(uuid,uuid,text,text,jsonb) to authenticated;
