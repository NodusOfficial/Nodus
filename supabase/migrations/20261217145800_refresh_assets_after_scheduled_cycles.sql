-- Scheduled intelligence cycles must refresh the persistent operational assets.
-- Without this call, the scheduler updates recommendations and memory but leaves
-- the Commitment Map, Execution Queue, Risk Register, Outcome Ledger and Memory
-- assets stale until an operator submits a signal or manually regenerates them.
create or replace function private.run_all_nodus_cycles()
returns integer
language plpgsql
security definer
set search_path to 'public','private'
as $function$
declare
  r record;
  n integer := 0;
  v_cycle_result jsonb;
  v_cycle_id uuid;
begin
  for r in
    select o.id
    from public.organizations o
    join public.organization_settings s on s.organization_id=o.id
    where s.scheduled_analysis_enabled=true
      and o.access_status<>'suspended'
      and not exists (
        select 1
        from public.orchestration_cycles c
        where c.organization_id=o.id
          and c.status='completed'
          and c.created_at > now()-make_interval(hours=>s.analysis_interval_hours)
      )
  loop
    v_cycle_result := private.run_nodus_cycle(r.id,'scheduled');
    if v_cycle_result->>'status' <> 'completed' then
      raise exception 'Scheduled NODUS cycle did not complete for organization %',r.id;
    end if;

    v_cycle_id := (v_cycle_result->>'cycle_id')::uuid;
    perform private.refresh_operational_assets(r.id,v_cycle_id,null,null);
    n := n + 1;
  end loop;
  return n;
end;
$function$;
