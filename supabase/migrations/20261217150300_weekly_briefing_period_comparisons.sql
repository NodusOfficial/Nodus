-- Add an explicit prior-period comparison to each weekly operational report.
-- This is record-based analysis. It never treats missing records as proof that
-- no business activity occurred, and it does not infer causation from deltas.
create or replace function private.refresh_weekly_briefing_comparisons()
returns integer
language plpgsql
security definer
set search_path to 'public','private'
as $function$
declare
  v_org record;
  v_week_start date := date_trunc('week', current_date - 7)::date;
  v_week_end date := date_trunc('week', current_date - 7)::date + 7;
  v_previous_start date := date_trunc('week', current_date - 7)::date - 7;
  v_current jsonb;
  v_previous jsonb;
  v_comparison jsonb;
  v_updated integer := 0;
begin
  for v_org in
    select id from public.organizations where access_status <> 'suspended'
  loop
    select jsonb_build_object(
      'verified_outcomes', (
        select count(*)::integer from public.commitment_outcomes o
        where o.organization_id=v_org.id and o.verification_status='verified'
          and o.occurred_at>=v_week_start and o.occurred_at<v_week_end
      ),
      'commitments_completed', (
        select count(*)::integer from public.commitments c
        where c.organization_id=v_org.id and c.status in ('completed','verified')
          and c.completed_at>=v_week_start and c.completed_at<v_week_end
      ),
      'tasks_completed', (
        select count(*)::integer from public.tasks t
        where t.organization_id=v_org.id and t.status='completed'
          and t.completed_at>=v_week_start and t.completed_at<v_week_end
      ),
      'missed_commitments', (
        select count(*)::integer from public.commitments c
        where c.organization_id=v_org.id and c.deadline>=v_week_start and c.deadline<v_week_end
          and (c.status not in ('completed','verified','cancelled')
            or (c.completed_at is not null and c.completed_at>c.deadline))
      ),
      'missed_tasks', (
        select count(*)::integer from public.tasks t
        where t.organization_id=v_org.id and t.due_at>=v_week_start and t.due_at<v_week_end
          and (t.status not in ('completed','cancelled')
            or (t.completed_at is not null and t.completed_at>t.due_at))
      ),
      'new_high_priority_findings', (
        select count(*)::integer from public.recommendations r
        where r.organization_id=v_org.id and r.priority in ('high','critical')
          and r.published_at>=v_week_start and r.published_at<v_week_end
      ),
      'new_opportunities', (
        select count(*)::integer from public.opportunities o
        where o.organization_id=v_org.id and o.created_at>=v_week_start and o.created_at<v_week_end
      )
    ) into v_current;

    select jsonb_build_object(
      'verified_outcomes', (
        select count(*)::integer from public.commitment_outcomes o
        where o.organization_id=v_org.id and o.verification_status='verified'
          and o.occurred_at>=v_previous_start and o.occurred_at<v_week_start
      ),
      'commitments_completed', (
        select count(*)::integer from public.commitments c
        where c.organization_id=v_org.id and c.status in ('completed','verified')
          and c.completed_at>=v_previous_start and c.completed_at<v_week_start
      ),
      'tasks_completed', (
        select count(*)::integer from public.tasks t
        where t.organization_id=v_org.id and t.status='completed'
          and t.completed_at>=v_previous_start and t.completed_at<v_week_start
      ),
      'missed_commitments', (
        select count(*)::integer from public.commitments c
        where c.organization_id=v_org.id and c.deadline>=v_previous_start and c.deadline<v_week_start
          and (c.status not in ('completed','verified','cancelled')
            or (c.completed_at is not null and c.completed_at>c.deadline))
      ),
      'missed_tasks', (
        select count(*)::integer from public.tasks t
        where t.organization_id=v_org.id and t.due_at>=v_previous_start and t.due_at<v_week_start
          and (t.status not in ('completed','cancelled')
            or (t.completed_at is not null and t.completed_at>t.due_at))
      ),
      'new_high_priority_findings', (
        select count(*)::integer from public.recommendations r
        where r.organization_id=v_org.id and r.priority in ('high','critical')
          and r.published_at>=v_previous_start and r.published_at<v_week_start
      ),
      'new_opportunities', (
        select count(*)::integer from public.opportunities o
        where o.organization_id=v_org.id and o.created_at>=v_previous_start and o.created_at<v_week_start
      )
    ) into v_previous;

    v_comparison := jsonb_build_object(
      'current_period', jsonb_build_object('start',v_week_start,'end_exclusive',v_week_end),
      'previous_period', jsonb_build_object('start',v_previous_start,'end_exclusive',v_week_start),
      'metrics', jsonb_build_object(
        'verified_outcomes', jsonb_build_object(
          'current',(v_current->>'verified_outcomes')::integer,
          'previous',(v_previous->>'verified_outcomes')::integer,
          'delta',(v_current->>'verified_outcomes')::integer-(v_previous->>'verified_outcomes')::integer
        ),
        'commitments_completed', jsonb_build_object(
          'current',(v_current->>'commitments_completed')::integer,
          'previous',(v_previous->>'commitments_completed')::integer,
          'delta',(v_current->>'commitments_completed')::integer-(v_previous->>'commitments_completed')::integer
        ),
        'tasks_completed', jsonb_build_object(
          'current',(v_current->>'tasks_completed')::integer,
          'previous',(v_previous->>'tasks_completed')::integer,
          'delta',(v_current->>'tasks_completed')::integer-(v_previous->>'tasks_completed')::integer
        ),
        'missed_commitments', jsonb_build_object(
          'current',(v_current->>'missed_commitments')::integer,
          'previous',(v_previous->>'missed_commitments')::integer,
          'delta',(v_current->>'missed_commitments')::integer-(v_previous->>'missed_commitments')::integer
        ),
        'missed_tasks', jsonb_build_object(
          'current',(v_current->>'missed_tasks')::integer,
          'previous',(v_previous->>'missed_tasks')::integer,
          'delta',(v_current->>'missed_tasks')::integer-(v_previous->>'missed_tasks')::integer
        ),
        'new_high_priority_findings', jsonb_build_object(
          'current',(v_current->>'new_high_priority_findings')::integer,
          'previous',(v_previous->>'new_high_priority_findings')::integer,
          'delta',(v_current->>'new_high_priority_findings')::integer-(v_previous->>'new_high_priority_findings')::integer
        ),
        'new_opportunities', jsonb_build_object(
          'current',(v_current->>'new_opportunities')::integer,
          'previous',(v_previous->>'new_opportunities')::integer,
          'delta',(v_current->>'new_opportunities')::integer-(v_previous->>'new_opportunities')::integer
        )
      ),
      'interpretation_limits', jsonb_build_array(
        'These are counts of records entered in each period, not a complete measure of business activity.',
        'A lower risk-finding count does not prove that risk was eliminated.',
        'Changes may reflect data-entry completeness as well as changes in the business.'
      )
    );

    update public.operational_briefings b
    set content=b.content || jsonb_build_object('period_comparison',v_comparison),
        source_refs=b.source_refs || jsonb_build_object(
          'comparison_period_start',v_previous_start,
          'comparison_period_end_exclusive',v_week_end
        )
    where b.organization_id=v_org.id
      and b.period_type='weekly'
      and b.period_start=v_week_start;

    if found then v_updated:=v_updated+1; end if;
  end loop;
  return v_updated;
end;
$function$;

revoke all on function private.refresh_weekly_briefing_comparisons() from public,anon,authenticated;

do $schedule$
declare
  v_job_id bigint;
begin
  select jobid into v_job_id from cron.job where jobname='nodus-weekly-comparison';
  if v_job_id is not null then
    perform cron.unschedule(v_job_id);
  end if;
  perform cron.schedule(
    'nodus-weekly-comparison',
    '40 2 * * 1',
    'select private.refresh_weekly_briefing_comparisons();'
  );
end;
$schedule$;
