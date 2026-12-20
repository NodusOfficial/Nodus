do $$
declare existing_job bigint;
begin
 select jobid into existing_job from cron.job where jobname='vishn-operational-monitor';
 if existing_job is not null then perform cron.unschedule(existing_job); end if;
 perform cron.schedule(
  'vishn-operational-monitor',
  '*/5 * * * *',
  'select private.run_operational_monitor_cycle(null::uuid);'
 );
end $$;