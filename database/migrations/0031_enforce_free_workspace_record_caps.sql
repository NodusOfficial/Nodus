create or replace function private.enforce_free_business_record_caps()
returns trigger language plpgsql security definer set search_path=public,private
as $$
declare current_plan text;max_count integer;current_count integer;
begin
 select plan into current_plan from public.organizations where id=new.organization_id for update;
 if current_plan='free' then
  max_count:=case when tg_table_name='clients' then 10 when tg_table_name='projects' then 20 else null end;
  if max_count is not null then
   execute format('select count(*) from public.%I where organization_id=$1',tg_table_name) into current_count using new.organization_id;
   if current_count>=max_count then raise exception 'Free workspace limit reached: % records maximum for %',max_count,tg_table_name using errcode='P0001'; end if;
  end if;
 end if;
 return new;
end;
$$;
drop trigger if exists free_client_record_cap on public.clients;
create trigger free_client_record_cap before insert on public.clients for each row execute function private.enforce_free_business_record_caps();
drop trigger if exists free_project_record_cap on public.projects;
create trigger free_project_record_cap before insert on public.projects for each row execute function private.enforce_free_business_record_caps();
create or replace function private.create_organization_with_context(
 p_name text,p_slug text,p_industry text default 'service_business',
 p_services text[] default '{}',p_current_challenges text[] default '{}',
 p_initial_clients text[] default '{}',p_initial_projects text[] default '{}'
) returns uuid language plpgsql security definer set search_path=public,private
as $$
declare new_org uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if coalesce(array_length(p_services,1),0)>30 or coalesce(array_length(p_current_challenges,1),0)>30
    or coalesce(array_length(p_initial_clients,1),0)>10 or coalesce(array_length(p_initial_projects,1),0)>20 then
  raise exception 'Free onboarding accepts at most 30 services, 30 challenges, 10 clients and 20 projects';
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
 select new_org,trim(x),trim(x),'active' from unnest(coalesce(p_initial_clients,'{}')) x where trim(x)<>'';
 insert into public.projects(organization_id,name,status)
 select new_org,trim(x),'active' from unnest(coalesce(p_initial_projects,'{}')) x where trim(x)<>'';
 return new_org;
end;
$$;
revoke all on function private.enforce_free_business_record_caps() from public,anon,authenticated;
revoke all on function private.create_organization_with_context(text,text,text,text[],text[],text[],text[]) from public,anon;
grant execute on function private.create_organization_with_context(text,text,text,text[],text[],text[],text[]) to authenticated;
