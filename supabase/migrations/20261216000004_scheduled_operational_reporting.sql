-- NODUS scheduled operational reporting.
-- Reports cover completed calendar periods and use persisted business records only.
-- They are durable, tenant-scoped artifacts; no synthetic narrative or unsupported metrics.

create table if not exists public.operational_reports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  report_type text not null check (report_type in ('daily_briefing','weekly_insights')),
  period_start timestamptz not null,
  period_end timestamptz not null,
  title text not null,
  content jsonb not null default '{}'::jsonb,
  source_refs jsonb not null default '{}'::jsonb,
  generation_version text not null default '1.0.0',
  generated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint operational_reports_period_check check (period_end > period_start),
  unique (organization_id, report_type, period_start)
);

create index if not exists operational_reports_org_generated_idx
  on public.operational_reports (organization_id, generated_at desc);
create index if not exists operational_reports_org_period_idx
  on public.operational_reports (organization_id, report_type, period_start desc);

alter table public.operational_reports enable row level security;
drop policy if exists "members read operational reports" on public.operational_reports;
create policy "members read operational reports"
  on public.operational_reports for select to authenticated
  using (private.is_org_member(organization_id));
grant select on public.operational_reports to authenticated;
revoke insert, update, delete on public.operational_reports from anon, authenticated;

create or replace function private.generate_operational_report(
  p_organization_id uuid,
  p_report_type text,
  p_period_start timestamptz default null
) returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_start timestamptz;
  v_end timestamptz;
  v_now timestamptz := now();
  v_content jsonb;
  v_report_id uuid;
  v_title text;
  v_open_tasks integer;
  v_overdue_tasks integer;
  v_completed_tasks integer;
  v_open_commitments integer;
  v_overdue_commitments integer;
  v_completed_commitments integer;
  v_open_opportunities integer;
  v_pipeline_value numeric;
  v_recommendations integer;
  v_feedback jsonb;
  v_outcomes integer;
begin
  if p_report_type not in ('daily_briefing','weekly_insights') then
    raise exception 'Unsupported operational report type';
  end if;

  if not exists (
    select 1 from public.organizations o
    where o.id = p_organization_id and o.access_status <> 'suspended'
  ) then
    raise exception 'Organization is unavailable';
  end if;

  if p_report_type = 'daily_briefing' then
    v_start := coalesce(p_period_start, date_trunc('day', v_now) - interval '1 day');
    v_end := v_start + interval '1 day';
    v_title := 'Daily Operational Briefing';
  else
    v_start := coalesce(p_period_start, date_trunc('week', v_now) - interval '1 week');
    v_end := v_start + interval '1 week';
    v_title := 'Weekly Business Insights';
  end if;

  if v_end > v_now then
    raise exception 'Reports can only cover completed periods';
  end if;

  select
    count(*) filter (where status not in ('completed','cancelled')),
    count(*) filter (where status not in ('completed','cancelled') and due_at < v_now),
    count(*) filter (where status = 'completed' and completed_at >= v_start and completed_at < v_end)
  into v_open_tasks, v_overdue_tasks, v_completed_tasks
  from public.tasks
  where organization_id = p_organization_id;

  select
    count(*) filter (where status not in ('completed','verified','cancelled')),
    count(*) filter (where status not in ('completed','verified','cancelled') and deadline < v_now),
    count(*) filter (where status in ('completed','verified') and completed_at >= v_start and completed_at < v_end)
  into v_open_commitments, v_overdue_commitments, v_completed_commitments
  from public.commitments
  where organization_id = p_organization_id;

  select count(*), coalesce(sum(estimated_value), 0)
  into v_open_opportunities, v_pipeline_value
  from public.opportunities
  where organization_id = p_organization_id
    and stage not in ('won','lost','dormant');

  select count(*) into v_recommendations
  from public.recommendations
  where organization_id = p_organization_id
    and published_at >= v_start and published_at < v_end
    and status = 'published';

  select jsonb_build_object(
    'accepted', count(*) filter (where feedback_status = 'accepted'),
    'rejected', count(*) filter (where feedback_status = 'rejected'),
    'ignored', count(*) filter (where feedback_status = 'ignored'),
    'completed', count(*) filter (where feedback_status = 'completed')
  ) into v_feedback
  from public.recommendation_feedback
  where organization_id = p_organization_id
    and created_at >= v_start and created_at < v_end;

  select count(*) into v_outcomes
  from public.commitment_outcomes
  where organization_id = p_organization_id
    and occurred_at >= v_start and occurred_at < v_end;

  v_content := jsonb_build_object(
    'report_type', p_report_type,
    'period', jsonb_build_object('start', v_start, 'end', v_end, 'timezone', 'UTC'),
    'generated_at', v_now,
    'executive_summary', jsonb_build_object(
      'tasks_completed', v_completed_tasks,
      'commitments_completed', v_completed_commitments,
      'overdue_tasks_now', v_overdue_tasks,
      'overdue_commitments_now', v_overdue_commitments,
      'recommendations_published_in_period', v_recommendations
    ),
    'current_operating_state', jsonb_build_object(
      'open_tasks', v_open_tasks,
      'overdue_tasks', v_overdue_tasks,
      'open_commitments', v_open_commitments,
      'overdue_commitments', v_overdue_commitments,
      'open_opportunities', v_open_opportunities,
      'recorded_open_pipeline_value', v_pipeline_value
    ),
    'period_activity', jsonb_build_object(
      'tasks_completed', v_completed_tasks,
      'commitments_completed', v_completed_commitments,
      'recommendations_published', v_recommendations,
      'recommendation_feedback', coalesce(v_feedback, '{}'::jsonb),
      'commitment_outcomes_recorded', v_outcomes
    ),
    'interpretation_limits', jsonb_build_array(
      'Metrics reflect records persisted in NODUS; unrecorded business activity is not inferred.',
      'Open pipeline value is recorded opportunity value, not a revenue forecast.',
      'Overdue counts describe the state at report generation time.',
      'Feedback records represent operator decisions, not proof of business impact.'
    )
  );

  insert into public.operational_reports (
    organization_id, report_type, period_start, period_end, title,
    content, source_refs, generation_version, generated_at
  ) values (
    p_organization_id, p_report_type, v_start, v_end, v_title,
    v_content,
    jsonb_build_object(
      'tasks', 'public.tasks',
      'commitments', 'public.commitments',
      'opportunities', 'public.opportunities',
      'recommendations', 'public.recommendations',
      'recommendation_feedback', 'public.recommendation_feedback',
      'commitment_outcomes', 'public.commitment_outcomes'
    ),
    '1.0.0', v_now
  )
  on conflict (organization_id, report_type, period_start)
  do update set
    period_end = excluded.period_end,
    title = excluded.title,
    content = excluded.content,
    source_refs = excluded.source_refs,
    generation_version = excluded.generation_version,
    generated_at = excluded.generated_at
  returning id into v_report_id;

  return jsonb_build_object(
    'report_id', v_report_id,
    'report_type', p_report_type,
    'period_start', v_start,
    'period_end', v_end,
    'generated_at', v_now,
    'status', 'generated'
  );
end;
$$;

create or replace function private.generate_due_daily_reports()
returns integer
language plpgsql
security definer
set search_path = public, private
as $$
declare r record; n integer := 0;
begin
  for r in
    select o.id
    from public.organizations o
    join public.organization_settings s on s.organization_id = o.id
    where s.scheduled_analysis_enabled = true
      and o.access_status <> 'suspended'
  loop
    perform private.generate_operational_report(r.id, 'daily_briefing', date_trunc('day', now()) - interval '1 day');
    n := n + 1;
  end loop;
  return n;
end;
$$;

create or replace function private.generate_due_weekly_reports()
returns integer
language plpgsql
security definer
set search_path = public, private
as $$
declare r record; n integer := 0;
begin
  for r in
    select o.id
    from public.organizations o
    join public.organization_settings s on s.organization_id = o.id
    where s.scheduled_analysis_enabled = true
      and o.access_status <> 'suspended'
  loop
    perform private.generate_operational_report(r.id, 'weekly_insights', date_trunc('week', now()) - interval '1 week');
    n := n + 1;
  end loop;
  return n;
end;
$$;

revoke all on function private.generate_operational_report(uuid,text,timestamptz) from public, anon, authenticated;
revoke all on function private.generate_due_daily_reports() from public, anon, authenticated;
revoke all on function private.generate_due_weekly_reports() from public, anon, authenticated;


-- Keep the five operational assets current on scheduled cycles as well as user-triggered runs.
create or replace function private.run_all_nodus_cycles()
returns integer
language plpgsql
security definer
set search_path = public, private
as $$
declare
  r record;
  n integer := 0;
  v_result jsonb;
  v_cycle_id uuid;
begin
  for r in
    select o.id
    from public.organizations o
    join public.organization_settings s on s.organization_id = o.id
    where s.scheduled_analysis_enabled = true
      and o.access_status <> 'suspended'
      and not exists (
        select 1 from public.orchestration_cycles c
        where c.organization_id = o.id and c.status = 'completed'
          and c.created_at > now() - make_interval(hours => s.analysis_interval_hours)
      )
  loop
    begin
      v_result := private.run_nodus_cycle(r.id, 'scheduled');
      v_cycle_id := (v_result->>'cycle_id')::uuid;
      perform private.refresh_operational_assets(r.id, v_cycle_id, null, null);
      n := n + 1;
    exception when others then
      insert into public.events (organization_id, entity_type, event_type, payload)
      values (r.id, 'scheduler', 'scheduled_intelligence_cycle_failed',
        jsonb_build_object('message', sqlerrm, 'occurred_at', now()));
    end;
  end loop;
  return n;
end;
$$;

revoke all on function private.run_all_nodus_cycles() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.unschedule(jobid) from cron.job
      where jobname in ('nodus-daily-operational-briefings','nodus-weekly-business-insights');
    perform cron.schedule(
      'nodus-daily-operational-briefings',
      '10 4 * * *',
      'select private.generate_due_daily_reports();'
    );
    perform cron.schedule(
      'nodus-weekly-business-insights',
      '20 4 * * 1',
      'select private.generate_due_weekly_reports();'
    );
  end if;
end
$$;
