create or replace function private.update_workspace_settings(
 p_org_id uuid,p_user_id uuid,p_name text,p_industry text,p_services text[],p_current_challenges text[],
 p_analysis_interval_hours integer,p_scheduled_analysis_enabled boolean,p_neglected_client_days integer,p_stalled_project_days integer
) returns boolean
language plpgsql security definer set search_path=public,private
as $$
declare current_plan text;current_access text;
begin
 if not exists(select 1 from public.organization_members m where m.organization_id=p_org_id and m.user_id=p_user_id and m.role in('owner','admin')) then raise exception 'Workspace owner or admin required'; end if;
 if length(trim(p_name))<2 or length(trim(p_name))>100 then raise exception 'Invalid workspace name'; end if;
 if p_industry not in('service_business','agency','consultancy','recruitment','professional_services','other') then raise exception 'Invalid business type'; end if;
 if p_analysis_interval_hours not in(1,2,4,6,12,24) then raise exception 'Invalid analysis interval'; end if;
 if p_neglected_client_days not between 3 and 180 or p_stalled_project_days not between 3 and 90 then raise exception 'Invalid intelligence thresholds'; end if;
 select plan,access_status into current_plan,current_access from public.organizations where id=p_org_id for update;
 if not found then raise exception 'Workspace not found'; end if;
 if p_scheduled_analysis_enabled and (current_plan<>'manual' or current_access<>'active') then raise exception 'Continuous scheduling requires active private access'; end if;
 update public.organizations set name=trim(p_name),industry=p_industry,updated_at=now() where id=p_org_id;
 update public.organization_settings set services=coalesce(p_services,'{}'),current_challenges=coalesce(p_current_challenges,'{}'),analysis_interval_hours=p_analysis_interval_hours,scheduled_analysis_enabled=p_scheduled_analysis_enabled,neglected_client_days=p_neglected_client_days,stalled_project_days=p_stalled_project_days,updated_at=now() where organization_id=p_org_id;
 insert into public.activity_logs(organization_id,actor_user_id,actor_type,action,entity_type,entity_id,details)
 values(p_org_id,p_user_id,'user','workspace_settings_updated','organization',p_org_id,jsonb_build_object('industry',p_industry,'analysis_interval_hours',p_analysis_interval_hours,'scheduled_analysis_enabled',p_scheduled_analysis_enabled));
 return true;
end;
$$;
revoke all on function private.update_workspace_settings(uuid,uuid,text,text,text[],text[],integer,boolean,integer,integer) from public,anon,authenticated;
grant execute on function private.update_workspace_settings(uuid,uuid,text,text,text[],text[],integer,boolean,integer,integer) to service_role;
create or replace function public.update_workspace_settings(
 p_org_id uuid,p_user_id uuid,p_name text,p_industry text,p_services text[],p_current_challenges text[],
 p_analysis_interval_hours integer,p_scheduled_analysis_enabled boolean,p_neglected_client_days integer,p_stalled_project_days integer
) returns boolean language sql security invoker set search_path=public,private
as $$ select private.update_workspace_settings(p_org_id,p_user_id,p_name,p_industry,p_services,p_current_challenges,p_analysis_interval_hours,p_scheduled_analysis_enabled,p_neglected_client_days,p_stalled_project_days); $$;
revoke all on function public.update_workspace_settings(uuid,uuid,text,text,text[],text[],integer,boolean,integer,integer) from public,anon,authenticated;
grant execute on function public.update_workspace_settings(uuid,uuid,text,text,text[],text[],integer,boolean,integer,integer) to service_role;
