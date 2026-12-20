do $$
declare d text;
begin
 d:=pg_get_functiondef('private.run_operational_monitor_cycle()'::regprocedure);
 d:=replace(d,$old$'Invoice '||inv.source_payload->>'number'||' shares its customer, number and currency with another record.'$old$,$new$format('Invoice %s shares its customer, number and currency with another record.',inv.source_payload->>'number')$new$);
 if position('format(''Invoice %s shares its customer' in d)=0 then raise exception 'Could not apply duplicate invoice summary precedence fix'; end if;
 execute d;
end $$;