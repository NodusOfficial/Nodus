create or replace function private.set_manual_access_status(
 p_org_id uuid,p_user_id uuid,p_status text
) returns text
language plpgsql security definer set search_path=public,private
as $$
declare current_plan text;
begin
 if p_status not in('active','suspended') then raise exception 'Unsupported manual access state'; end if;
 select plan into current_plan from public.organizations where id=p_org_id for update;
 if not found then raise exception 'Workspace not found'; end if;
 if p_status='active' and current_plan<>'manual' then raise exception 'Only manually activated workspaces can be reactivated'; end if;
 update public.organizations set access_status=p_status where id=p_org_id;
 update public.organization_settings set scheduled_analysis_enabled=(p_status='active') where organization_id=p_org_id;
 insert into public.activity_logs(organization_id,actor_user_id,actor_type,action,entity_type,entity_id,details)
 values(p_org_id,p_user_id,'admin',case when p_status='active' then 'workspace_access_reactivated' else 'workspace_access_suspended' end,'organization',p_org_id,jsonb_build_object('access_status',p_status));
 return p_status;
end;
$$;
revoke all on function private.set_manual_access_status(uuid,uuid,text) from public,anon,authenticated;
grant execute on function private.set_manual_access_status(uuid,uuid,text) to service_role;
create or replace function public.set_manual_access_status(p_org_id uuid,p_user_id uuid,p_status text)
returns text language sql security invoker set search_path=public,private
as $$ select private.set_manual_access_status(p_org_id,p_user_id,p_status); $$;
revoke all on function public.set_manual_access_status(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.set_manual_access_status(uuid,uuid,text) to service_role;
