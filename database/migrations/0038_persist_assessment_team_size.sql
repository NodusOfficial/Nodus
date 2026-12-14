alter table public.organization_settings add column if not exists team_size text not null default 'solo';
alter table public.organization_settings drop constraint if exists organization_settings_team_size_check;
alter table public.organization_settings add constraint organization_settings_team_size_check check(team_size in('solo','2-10','11-50','50+'));
drop function if exists public.create_organization_with_context(text,text,text,text[],text[],text[],text[]);
drop function if exists private.create_organization_with_context(text,text,text,text[],text[],text[],text[]);
create function private.create_organization_with_context(
 p_name text,p_slug text,p_industry text default 'service_business',
 p_services text[] default '{}',p_current_challenges text[] default '{}',
 p_initial_clients text[] default '{}',p_initial_projects text[] default '{}',p_team_size text default 'solo'
) returns uuid language plpgsql security definer set search_path=public,private
as $$
declare new_org uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_team_size not in('solo','2-10','11-50','50+') then raise exception 'Invalid team size'; end if;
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
 set team_size=p_team_size,
     services=(select coalesce(array_agg(distinct trim(x)),'{}') from unnest(coalesce(p_services,'{}')) x where trim(x)<>''),
     current_challenges=(select coalesce(array_agg(distinct trim(x)),'{}') from unnest(coalesce(p_current_challenges,'{}')) x where trim(x)<>'')
 where organization_id=new_org;
 insert into public.clients(organization_id,name,company,status)
 select new_org,trim(x),trim(x),'active' from unnest(coalesce(p_initial_clients,'{}')) x where trim(x)<>'';
 insert into public.projects(organization_id,name,status)
 select new_org,trim(x),'active' from unnest(coalesce(p_initial_projects,'{}')) x where trim(x)<>'';
 return new_org;
end;
$$;
create function public.create_organization_with_context(
 p_name text,p_slug text,p_industry text default 'service_business',
 p_services text[] default '{}',p_current_challenges text[] default '{}',
 p_initial_clients text[] default '{}',p_initial_projects text[] default '{}',p_team_size text default 'solo'
) returns uuid language sql security invoker set search_path=public,private
as $$ select private.create_organization_with_context(p_name,p_slug,p_industry,p_services,p_current_challenges,p_initial_clients,p_initial_projects,p_team_size); $$;
revoke all on function private.create_organization_with_context(text,text,text,text[],text[],text[],text[],text) from public,anon;
grant execute on function private.create_organization_with_context(text,text,text,text[],text[],text[],text[],text) to authenticated;
revoke all on function public.create_organization_with_context(text,text,text,text[],text[],text[],text[],text) from public,anon;
grant execute on function public.create_organization_with_context(text,text,text,text[],text[],text[],text[],text) to authenticated;
drop function if exists public.update_workspace_settings(uuid,uuid,text,text,text[],text[],integer,boolean,integer,integer);
drop function if exists private.update_workspace_settings(uuid,uuid,text,text,text[],text[],integer,boolean,integer,integer);
create function private.update_workspace_settings(
 p_org_id uuid,p_user_id uuid,p_name text,p_industry text,p_services text[],p_current_challenges text[],
 p_analysis_interval_hours integer,p_scheduled_analysis_enabled boolean,p_neglected_client_days integer,p_stalled_project_days integer,p_team_size text
) returns boolean language plpgsql security definer set search_path=public,private
as $$
declare current_plan text;current_access text;current_expiry timestamptz;
begin
 if not exists(select 1 from public.organization_members m where m.organization_id=p_org_id and m.user_id=p_user_id and m.role in('owner','admin')) then raise exception 'Workspace owner or admin required'; end if;
 if length(trim(p_name))<2 or length(trim(p_name))>100 then raise exception 'Invalid workspace name'; end if;
 if p_industry not in('service_business','marketing_agency','web_agency','consulting','recruitment') then raise exception 'Invalid business type'; end if;
 if p_team_size not in('solo','2-10','11-50','50+') then raise exception 'Invalid team size'; end if;
 if p_analysis_interval_hours not in(1,2,4,6,12,24) then raise exception 'Invalid analysis interval'; end if;
 if p_neglected_client_days not between 3 and 180 or p_stalled_project_days not between 3 and 90 then raise exception 'Invalid intelligence thresholds'; end if;
 select plan,access_status,access_expires_at into current_plan,current_access,current_expiry from public.organizations where id=p_org_id for update;
 if not found then raise exception 'Workspace not found'; end if;
 if p_scheduled_analysis_enabled and not (
  (current_plan='manual' and current_access='active' and (current_expiry is null or current_expiry>now())) or
  (current_plan='free' and current_access='free' and p_analysis_interval_hours=24)
 ) then raise exception 'Free workspaces are limited to daily intelligence; paid continuous scheduling requires an unexpired access term'; end if;
 update public.organizations set name=trim(p_name),industry=p_industry,updated_at=now() where id=p_org_id;
 update public.organization_settings set team_size=p_team_size,services=coalesce(p_services,'{}'),current_challenges=coalesce(p_current_challenges,'{}'),analysis_interval_hours=p_analysis_interval_hours,scheduled_analysis_enabled=p_scheduled_analysis_enabled,neglected_client_days=p_neglected_client_days,stalled_project_days=p_stalled_project_days,updated_at=now() where organization_id=p_org_id;
 insert into public.activity_logs(organization_id,actor_user_id,actor_type,action,entity_type,entity_id,details)
 values(p_org_id,p_user_id,'user','workspace_settings_updated','organization',p_org_id,jsonb_build_object('industry',p_industry,'team_size',p_team_size,'analysis_interval_hours',p_analysis_interval_hours,'scheduled_analysis_enabled',p_scheduled_analysis_enabled));
 return true;
end;
$$;
create function public.update_workspace_settings(
 p_org_id uuid,p_user_id uuid,p_name text,p_industry text,p_services text[],p_current_challenges text[],
 p_analysis_interval_hours integer,p_scheduled_analysis_enabled boolean,p_neglected_client_days integer,p_stalled_project_days integer,p_team_size text
) returns boolean language sql security invoker set search_path=public,private
as $$ select private.update_workspace_settings(p_org_id,p_user_id,p_name,p_industry,p_services,p_current_challenges,p_analysis_interval_hours,p_scheduled_analysis_enabled,p_neglected_client_days,p_stalled_project_days,p_team_size); $$;
revoke all on function private.update_workspace_settings(uuid,uuid,text,text,text[],text[],integer,boolean,integer,integer,text) from public,anon,authenticated;
grant execute on function private.update_workspace_settings(uuid,uuid,text,text,text[],text[],integer,boolean,integer,integer,text) to service_role;
revoke all on function public.update_workspace_settings(uuid,uuid,text,text,text[],text[],integer,boolean,integer,integer,text) from public,anon,authenticated;
grant execute on function public.update_workspace_settings(uuid,uuid,text,text,text[],text[],integer,boolean,integer,integer,text) to service_role;
