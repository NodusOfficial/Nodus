-- Ensure calibration sees dimensions populated by the enrichment trigger.
-- PostgreSQL runs same-timing triggers alphabetically; zz_ runs after enrich_.
drop trigger if exists apply_recommendation_calibration on public.recommendations;
drop trigger if exists zz_apply_recommendation_calibration on public.recommendations;
create trigger zz_apply_recommendation_calibration
before insert on public.recommendations
for each row execute function private.apply_recommendation_calibration();

-- Persist deterministic daily and weekly operating briefs from tenant-scoped records.
create table if not exists public.operational_briefings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  period_type text not null check (period_type in ('daily','weekly')),
  period_start date not null,
  period_end date not null,
  generated_at timestamptz not null default now(),
  content jsonb not null default '{}'::jsonb,
  source_refs jsonb not null default '[]'::jsonb,
  unique (organization_id,period_type,period_start)
);
create index if not exists operational_briefings_org_period_idx
  on public.operational_briefings(organization_id,period_type,period_start desc);
alter table public.operational_briefings enable row level security;
drop policy if exists "members read operational briefings" on public.operational_briefings;
create policy "members read operational briefings"
  on public.operational_briefings for select to authenticated
  using (private.is_org_member(organization_id));
grant select on public.operational_briefings to authenticated;

create or replace function private.refresh_operational_briefings()
returns integer
language plpgsql
security definer
set search_path to public,private
as $function$
declare
  v_org record;
  v_period record;
  v_changed jsonb;
  v_improved jsonb;
  v_worsened jsonb;
  v_attention jsonb;
  v_opportunities jsonb;
  v_outcomes jsonb;
  v_missed jsonb;
  v_risks jsonb;
  v_value jsonb;
  v_changes integer := 0;
  v_content jsonb;
  v_source_refs jsonb;
  v_coverage jsonb;
begin
  for v_org in select id from public.organizations where access_status <> 'suspended'
  loop
    for v_period in
      select 'daily'::text period_type,(current_date-1)::date period_start,current_date::date period_end
      union all
      select 'weekly'::text,(date_trunc('week',current_date-7)::date),(date_trunc('week',current_date-7)::date+7)
      where extract(isodow from current_date)=1
    loop
      select coalesce(jsonb_agg(jsonb_build_object(
        'event_type',e.event_type,'entity_type',e.entity_type,'entity_id',e.entity_id,'occurred_at',e.created_at
      ) order by e.created_at desc),'[]'::jsonb)
      into v_changed from public.events e
      where e.organization_id=v_org.id and e.created_at>=v_period.period_start
        and e.created_at<v_period.period_end;

      select coalesce(jsonb_agg(x.item order by x.occurred_at desc),'[]'::jsonb)
      into v_improved from (
        select jsonb_build_object('kind','commitment_completed','id',c.id,'title',c.title,'occurred_at',c.completed_at) item,c.completed_at occurred_at
        from public.commitments c where c.organization_id=v_org.id and c.status in ('completed','verified')
          and c.completed_at>=v_period.period_start and c.completed_at<v_period.period_end
        union all
        select jsonb_build_object('kind','task_completed','id',t.id,'title',t.title,'occurred_at',t.completed_at),t.completed_at
        from public.tasks t where t.organization_id=v_org.id and t.status='completed'
          and t.completed_at>=v_period.period_start and t.completed_at<v_period.period_end
        union all
        select jsonb_build_object('kind','verified_commitment_outcome','id',o.id,'commitment_id',o.commitment_id,
          'outcome',o.outcome,'result',o.result,'value_amount',o.value_amount,'currency',o.currency,'occurred_at',o.occurred_at),o.occurred_at
        from public.commitment_outcomes o where o.organization_id=v_org.id and o.verification_status='verified'
          and o.occurred_at>=v_period.period_start and o.occurred_at<v_period.period_end
      ) x;

      select coalesce(jsonb_agg(x.item),'[]'::jsonb)
      into v_worsened from (
        select jsonb_build_object('kind','blocked_commitment','id',c.id,'title',c.title,'deadline',c.deadline) item
        from public.commitments c where c.organization_id=v_org.id and c.status='blocked'
        union all
        select jsonb_build_object('kind','overdue_commitment','id',c.id,'title',c.title,'deadline',c.deadline)
        from public.commitments c where c.organization_id=v_org.id and c.deadline<now()
          and c.status not in ('completed','verified','cancelled')
        union all
        select jsonb_build_object('kind','blocked_task','id',t.id,'title',t.title,'due_at',t.due_at)
        from public.tasks t where t.organization_id=v_org.id and t.status='blocked'
        union all
        select jsonb_build_object('kind','on_hold_project','id',p.id,'name',p.name,'updated_at',p.updated_at)
        from public.projects p where p.organization_id=v_org.id and p.status='on_hold'
          and p.updated_at>=v_period.period_start and p.updated_at<v_period.period_end
      ) x;

      select coalesce(jsonb_agg(x.item),'[]'::jsonb)
      into v_attention from (
        select jsonb_build_object('kind','commitment','id',c.id,'title',c.title,'owner',c.owner,'deadline',c.deadline,'business_impact',c.business_impact) item
        from public.commitments c where c.organization_id=v_org.id
          and c.status not in ('completed','verified','cancelled')
          and (c.deadline<=now()+interval '3 days' or c.business_impact in ('high','critical'))
        union all
        select jsonb_build_object('kind','task','id',t.id,'title',t.title,'priority',t.priority,'due_at',t.due_at)
        from public.tasks t where t.organization_id=v_org.id and t.status not in ('completed','cancelled')
          and (t.due_at<=now()+interval '3 days' or t.priority in ('high','urgent'))
        union all
        select jsonb_build_object('kind','opportunity_follow_up','id',o.id,'title',o.title,'stage',o.stage,'next_follow_up_at',o.next_follow_up_at)
        from public.opportunities o where o.organization_id=v_org.id and o.stage not in ('won','lost')
          and o.next_follow_up_at<=now()+interval '3 days'
      ) x;

      select coalesce(jsonb_agg(jsonb_build_object(
        'id',o.id,'title',o.title,'stage',o.stage,'opportunity_type',o.opportunity_type,
        'estimated_value',o.estimated_value,'currency',o.currency,'created_at',o.created_at
      ) order by o.created_at desc),'[]'::jsonb)
      into v_opportunities from public.opportunities o
      where o.organization_id=v_org.id and o.created_at>=v_period.period_start
        and o.created_at<v_period.period_end;

      select coalesce(jsonb_agg(jsonb_build_object(
        'id',o.id,'commitment_id',o.commitment_id,'outcome',o.outcome,'result',o.result,
        'value_amount',o.value_amount,'currency',o.currency,'evidence_note',o.evidence_note,
        'occurred_at',o.occurred_at
      ) order by o.occurred_at desc),'[]'::jsonb)
      into v_outcomes from public.commitment_outcomes o
      where o.organization_id=v_org.id and o.verification_status='verified'
        and o.occurred_at>=v_period.period_start and o.occurred_at<v_period.period_end;

      select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',c.title,'owner',c.owner,'deadline',c.deadline)
        order by c.deadline),'[]'::jsonb)
      into v_missed from public.commitments c
      where c.organization_id=v_org.id and c.deadline>=v_period.period_start
        and c.deadline<v_period.period_end and c.status not in ('completed','verified','cancelled');

      select coalesce(jsonb_agg(jsonb_build_object(
        'id',r.id,'title',r.title,'priority',r.priority,'source_finding_type',r.source_finding_type,
        'published_at',r.published_at,'expected_outcome',r.expected_outcome
      ) order by r.priority_score desc,r.published_at desc),'[]'::jsonb)
      into v_risks from public.recommendations r
      where r.organization_id=v_org.id and r.priority in ('high','critical')
        and r.published_at>=v_period.period_start and r.published_at<v_period.period_end;

      select coalesce(jsonb_agg(jsonb_build_object('currency',x.currency,'verified_value',x.total_value)),'[]'::jsonb)
      into v_value from (
        select o.currency,sum(o.value_amount) total_value
        from public.commitment_outcomes o
        where o.organization_id=v_org.id and o.verification_status='verified'
          and o.value_amount is not null and o.occurred_at>=v_period.period_start
          and o.occurred_at<v_period.period_end
        group by o.currency
      ) x;

      select jsonb_build_object(
        'events', (select count(*) from public.events e where e.organization_id=v_org.id and e.created_at>=v_period.period_start and e.created_at<v_period.period_end),
        'commitments',(select count(*) from public.commitments c where c.organization_id=v_org.id),
        'tasks',(select count(*) from public.tasks t where t.organization_id=v_org.id),
        'opportunities',(select count(*) from public.opportunities o where o.organization_id=v_org.id)
      ) into v_coverage;

      if v_period.period_type='daily' then
        v_content:=jsonb_build_object(
          'what_changed',v_changed,'what_improved',v_improved,'what_worsened',v_worsened,
          'needs_attention',v_attention,'opportunities_emerged',v_opportunities,'coverage',v_coverage,
          'data_note',case when (v_coverage->>'commitments')::int=0 and (v_coverage->>'tasks')::int=0
            then 'No commitments or tasks are recorded. This is not evidence that no business activity occurred.'
            else 'Briefing is limited to records connected to this workspace.' end
        );
      else
        v_content:=jsonb_build_object(
          'outcomes_occurred',v_outcomes,'missed_deadlines',v_missed,'risks_increased',v_risks,
          'verified_value_by_currency',v_value,
          'what_should_change',case
            when jsonb_array_length(v_missed)>0 then jsonb_build_array('Assign an accountable owner and a revised date to each missed commitment.')
            when jsonb_array_length(v_risks)>0 then jsonb_build_array('Review newly elevated risks against their source evidence and update the response owner.')
            else jsonb_build_array('No operational change is supported by the recorded evidence for this period.')
          end,
          'coverage',v_coverage,
          'data_note','Only verified commitment outcomes are included in outcome and value totals. Missing records are not interpreted as proof of no activity.'
        );
      end if;

      v_source_refs:=jsonb_build_object('period_start',v_period.period_start,'period_end_exclusive',v_period.period_end,
        'tables',jsonb_build_array('events','commitments','tasks','projects','opportunities','commitment_outcomes','recommendations'));
      insert into public.operational_briefings(organization_id,period_type,period_start,period_end,generated_at,content,source_refs)
      values(v_org.id,v_period.period_type,v_period.period_start,v_period.period_end,now(),v_content,v_source_refs)
      on conflict(organization_id,period_type,period_start)
      do update set period_end=excluded.period_end,generated_at=excluded.generated_at,content=excluded.content,source_refs=excluded.source_refs;
      v_changes:=v_changes+1;
    end loop;
  end loop;
  return v_changes;
end;
$function$;
revoke all on function private.refresh_operational_briefings() from public,anon,authenticated;

do $schedule$
declare v_job bigint;
begin
  if exists(select 1 from pg_extension where extname='pg_cron') then
    select jobid into v_job from cron.job where jobname='nodus-daily-briefing' limit 1;
    if v_job is not null then perform cron.unschedule(v_job); end if;
    perform cron.schedule('nodus-daily-briefing','15 2 * * *','select private.refresh_operational_briefings();');
  end if;
end
$schedule$;
