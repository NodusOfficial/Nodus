create or replace function private.activate_manual_access(
 p_org_id uuid,p_user_id uuid,p_code_version text default 'manual-v1'
) returns uuid
language plpgsql security definer set search_path=public,private
as $$
declare activation_id uuid;
begin
 if not exists(select 1 from public.organization_members m where m.organization_id=p_org_id and m.user_id=p_user_id and m.role in('owner','admin')) then
  raise exception 'Workspace owner or admin membership required';
 end if;
 update public.organizations set plan='manual',access_status='active' where id=p_org_id;
 if not found then raise exception 'Workspace not found'; end if;
 update public.organization_settings set scheduled_analysis_enabled=true,analysis_interval_hours=1 where organization_id=p_org_id;
 insert into public.manual_access_activations(organization_id,activated_by,code_version)
 values(p_org_id,p_user_id,coalesce(nullif(trim(p_code_version),''),'manual-v1'))
 on conflict(organization_id) do update set activated_by=excluded.activated_by,code_version=excluded.code_version,activated_at=now()
 returning id into activation_id;
 insert into public.activity_logs(organization_id,actor_user_id,actor_type,action,entity_type,entity_id,details)
 values(p_org_id,p_user_id,'user','manual_workspace_access_activated','organization',p_org_id,jsonb_build_object('code_version',coalesce(nullif(trim(p_code_version),''),'manual-v1')));
 return activation_id;
end;
$$;
revoke all on function private.activate_manual_access(uuid,uuid,text) from public,anon,authenticated;
grant execute on function private.activate_manual_access(uuid,uuid,text) to service_role;
create or replace function public.activate_manual_access(p_org_id uuid,p_user_id uuid,p_code_version text default 'manual-v1')
returns uuid language sql security invoker set search_path=public,private
as $$ select private.activate_manual_access(p_org_id,p_user_id,p_code_version); $$;
revoke all on function public.activate_manual_access(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.activate_manual_access(uuid,uuid,text) to service_role;
