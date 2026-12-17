-- Schedule weekly operational reports independently of the daily briefing job.
-- The report builder creates the prior Monday-to-Monday weekly period only
-- when run on Monday. Its unique period key makes reruns idempotent.
select cron.schedule(
  'nodus-weekly-briefing',
  '30 2 * * 1',
  'select private.refresh_operational_briefings();'
);
