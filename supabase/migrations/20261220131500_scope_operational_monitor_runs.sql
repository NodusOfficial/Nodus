do $$
declare d text;
begin
 d:=pg_get_functiondef('private.run_operational_monitor_cycle()'::regprocedure);
 d:=replace(d,'private.run_operational_monitor_cycle()','private.run_operational_monitor_cycle(p_organization_id uuid default null)');
 d:=replace(d,'select distinct organization_id from public.operational_source_records','select distinct organization_id from public.operational_source_records where p_organization_id is null or organization_id=p_organization_id');
 if position('p_organization_id uuid default null' in d)=0 or position('where p_organization_id is null or organization_id=p_organization_id' in d)=0 then raise exception 'Could not scope the operational monitor cycle'; end if;
 execute d;
end $$;
revoke all on function private.run_operational_monitor_cycle(uuid) from public,anon,authenticated;
create or replace function public.run_operational_monitor_now(p_organization_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.is_org_member(p_organization_id) then raise exception 'Workspace membership required'; end if;
 return private.run_operational_monitor_cycle(p_organization_id);
end; $$;
revoke all on function public.run_operational_monitor_now(uuid) from public,anon;
grant execute on function public.run_operational_monitor_now(uuid) to authenticated;