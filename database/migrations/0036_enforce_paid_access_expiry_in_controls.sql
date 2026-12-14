create or replace function private.update_workspace_settings(
 p_org_id uuid,p_user_id uuid,p_name text,p_industry text,p_services text[],p_current_challenges text[],
 p_analysis_interval_hours integer,p_scheduled_analysis_enabled boolean,p_neglected_client_days integer,p_stalled_project_days integer
) returns boolean language plpgsql security definer set search_path=public,private
as $$
declare current_plan text;current_access text;current_expiry timestamptz;
begin
 if not exists(select 1 from public.organization_members m where m.organization_id=p_org_id and m.user_id=p_user_id and m.role in('owner','admin')) then raise exception 'Workspace owner or admin required'; end if;
 if length(trim(p_name))<2 or length(trim(p_name))>100 then raise exception 'Invalid workspace name'; end if;
 if p_industry not in('service_business','marketing_agency','web_agency','consulting','recruitment') then raise exception 'Invalid business type'; end if;
 if p_analysis_interval_hours not in(1,2,4,6,12,24) then raise exception 'Invalid analysis interval'; end if;
 if p_neglected_client_days not between 3 and 180 or p_stalled_project_days not between 3 and 90 then raise exception 'Invalid intelligence thresholds'; end if;
 select plan,access_status,access_expires_at into current_plan,current_access,current_expiry from public.organizations where id=p_org_id for update;
 if not found then raise exception 'Workspace not found'; end if;
 if p_scheduled_analysis_enabled and not (
  (current_plan='manual' and current_access='active' and (current_expiry is null or current_expiry>now())) or
  (current_plan='free' and current_access='free' and p_analysis_interval_hours=24)
 ) then raise exception 'Free workspaces are limited to daily intelligence; paid continuous scheduling requires an unexpired access term'; end if;
 update public.organizations set name=trim(p_name),industry=p_industry,updated_at=now() where id=p_org_id;
 update public.organization_settings set services=coalesce(p_services,'{}'),current_challenges=coalesce(p_current_challenges,'{}'),analysis_interval_hours=p_analysis_interval_hours,scheduled_analysis_enabled=p_scheduled_analysis_enabled,neglected_client_days=p_neglected_client_days,stalled_project_days=p_stalled_project_days,updated_at=now() where organization_id=p_org_id;
 insert into public.activity_logs(organization_id,actor_user_id,actor_type,action,entity_type,entity_id,details)
 values(p_org_id,p_user_id,'user','workspace_settings_updated','organization',p_org_id,jsonb_build_object('industry',p_industry,'analysis_interval_hours',p_analysis_interval_hours,'scheduled_analysis_enabled',p_scheduled_analysis_enabled));
 return true;
end;
$$;
create or replace function private.set_manual_access_status(p_org_id uuid,p_user_id uuid,p_status text)
returns text language plpgsql security definer set search_path=public,private
as $$
declare current_plan text;current_expiry timestamptz;
begin
 if p_status not in('active','suspended') then raise exception 'Unsupported manual access state'; end if;
 select plan,access_expires_at into current_plan,current_expiry from public.organizations where id=p_org_id for update;
 if not found then raise exception 'Workspace not found'; end if;
 if p_status='active' and current_plan<>'manual' then raise exception 'Only manually activated workspaces can be reactivated'; end if;
 if p_status='active' and current_expiry is not null and current_expiry<=now() then raise exception 'The monthly access term has expired; verify a renewal payment before reactivation'; end if;
 update public.organizations set access_status=p_status where id=p_org_id;
 update public.organization_settings set scheduled_analysis_enabled=(p_status='active') where organization_id=p_org_id;
 insert into public.activity_logs(organization_id,actor_user_id,actor_type,action,entity_type,entity_id,details)
 values(p_org_id,p_user_id,'admin',case when p_status='active' then 'workspace_access_reactivated' else 'workspace_access_suspended' end,'organization',p_org_id,jsonb_build_object('access_status',p_status));
 return p_status;
end;
$$;
