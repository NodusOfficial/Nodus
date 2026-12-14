alter table public.organization_settings
 add column if not exists services text[] not null default '{}',
 add column if not exists current_challenges text[] not null default '{}';

create or replace function private.create_organization_with_context(
 p_name text,
 p_slug text,
 p_industry text default 'service_business',
 p_services text[] default '{}',
 p_current_challenges text[] default '{}',
 p_initial_clients text[] default '{}',
 p_initial_projects text[] default '{}'
) returns uuid
language plpgsql
security definer
set search_path=public,private
as $$
declare
 new_org uuid;
 item text;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if coalesce(array_length(p_services,1),0)>30 or coalesce(array_length(p_current_challenges,1),0)>30
    or coalesce(array_length(p_initial_clients,1),0)>100 or coalesce(array_length(p_initial_projects,1),0)>100 then
   raise exception 'Onboarding accepts at most 30 services, 30 challenges, 100 clients and 100 projects';
 end if;
 if exists(select 1 from unnest(coalesce(p_services,'{}')) x where length(trim(x))>120)
    or exists(select 1 from unnest(coalesce(p_current_challenges,'{}')) x where length(trim(x))>240)
    or exists(select 1 from unnest(coalesce(p_initial_clients,'{}')) x where length(trim(x))>160)
    or exists(select 1 from unnest(coalesce(p_initial_projects,'{}')) x where length(trim(x))>160) then
   raise exception 'An onboarding entry exceeds its allowed length';
 end if;
 new_org:=private.create_organization(p_name,p_slug,p_industry);
 update public.organization_settings
  set services=(select coalesce(array_agg(distinct trim(x)),'{}') from unnest(coalesce(p_services,'{}')) x where trim(x)<>''),
      current_challenges=(select coalesce(array_agg(distinct trim(x)),'{}') from unnest(coalesce(p_current_challenges,'{}')) x where trim(x)<>'')
  where organization_id=new_org;
 insert into public.clients(organization_id,name,company,status)
 select new_org,trim(x),trim(x),'active'
 from unnest(coalesce(p_initial_clients,'{}')) x
 where trim(x)<>'';
 insert into public.projects(organization_id,name,status)
 select new_org,trim(x),'active'
 from unnest(coalesce(p_initial_projects,'{}')) x
 where trim(x)<>'';
 return new_org;
end;
$$;
revoke all on function private.create_organization_with_context(text,text,text,text[],text[],text[],text[]) from public,anon,authenticated;
grant execute on function private.create_organization_with_context(text,text,text,text[],text[],text[],text[]) to authenticated;
create or replace function public.create_organization_with_context(
 p_name text,p_slug text,p_industry text default 'service_business',
 p_services text[] default '{}',p_current_challenges text[] default '{}',
 p_initial_clients text[] default '{}',p_initial_projects text[] default '{}'
) returns uuid
language sql security invoker set search_path=public,private
as $$ select private.create_organization_with_context(p_name,p_slug,p_industry,p_services,p_current_challenges,p_initial_clients,p_initial_projects); $$;
revoke all on function public.create_organization_with_context(text,text,text,text[],text[],text[],text[]) from public,anon;
grant execute on function public.create_organization_with_context(text,text,text,text[],text[],text[],text[]) to authenticated;
