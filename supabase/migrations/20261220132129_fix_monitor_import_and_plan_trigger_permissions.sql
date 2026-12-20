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