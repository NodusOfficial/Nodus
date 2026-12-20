do $$
declare d text;
begin
 d:=pg_get_functiondef('private.run_operational_monitor_cycle(uuid)'::regprocedure);
 d:=replace(d,
  $old$begin
  for org in$old$,
  $new$begin
  if auth.uid() is not null then
    if p_organization_id is null or not private.is_org_member(p_organization_id) then
      raise exception 'Workspace membership required for scoped monitor execution';
    end if;
  end if;
  for org in$new$
 );
 if position('Workspace membership required for scoped monitor execution' in d)=0 then raise exception 'Could not add scoped monitor authorization'; end if;
 execute d;
end $$;

create or replace function public.run_operational_monitor_now(p_organization_id uuid)
returns jsonb language plpgsql security invoker set search_path = ''
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.is_org_member(p_organization_id) then raise exception 'Workspace membership required'; end if;
 return private.run_operational_monitor_cycle(p_organization_id);
end;
$$;
revoke all on function public.run_operational_monitor_now(uuid) from public,anon;
grant execute on function public.run_operational_monitor_now(uuid) to authenticated;
grant execute on function private.run_operational_monitor_cycle(uuid) to authenticated;

do $$
declare d text;
begin
 d:=pg_get_functiondef('public.replace_operational_source_records(uuid,text,jsonb)'::regprocedure);
 d:=replace(d,
  'if jsonb_typeof(p_rows) <> ''array'' or jsonb_array_length(p_rows) > 20000 then',
  'if p_rows is null or jsonb_typeof(p_rows) <> ''array'' or jsonb_array_length(p_rows) > 20000 then'
 );
 if position('p_rows is null or jsonb_typeof' in d)=0 then raise exception 'Could not harden null import validation'; end if;
 execute d;
end $$;

create or replace function private.attach_operational_plan()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare plan jsonb;
begin
 plan:=private.operational_plan_for_category(new.category);
 if plan is null then return new; end if;
 new.assigned_worker:=plan->>'worker';
 new.required_capability:=plan->>'capability';
 new.operation_objective:=plan->>'objective';
 new.work_steps:=plan->'steps';
 new.acceptance_criteria:=plan->'acceptance';
 new.authority_boundary:=plan->>'authority';
 return new;
end;
$$;
revoke all on function private.attach_operational_plan() from public,anon,authenticated;
grant execute on function private.try_operational_timestamp(text) to authenticated;

create index if not exists operational_source_records_imported_by_idx on public.operational_source_records(imported_by);
create index if not exists operational_findings_last_run_id_idx on public.operational_findings(last_run_id);