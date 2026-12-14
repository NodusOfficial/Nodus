-- NODUS additive operational-intelligence migration.
-- Requires the existing NODUS Supabase foundation tables and private.is_org_member(uuid).

create table if not exists public.recommendation_feedback (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 recommendation_id uuid not null references public.recommendations(id) on delete cascade,
 feedback_status text not null check(feedback_status in ('accepted','rejected','ignored','completed')),
 feedback_note text,
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now()
);
create index if not exists recommendation_feedback_org_rec_idx on public.recommendation_feedback(organization_id,recommendation_id,created_at desc);
create index if not exists recommendation_feedback_org_status_idx on public.recommendation_feedback(organization_id,feedback_status,created_at desc);
alter table public.recommendation_feedback enable row level security;
drop policy if exists "members read recommendation feedback" on public.recommendation_feedback;
create policy "members read recommendation feedback" on public.recommendation_feedback for select to authenticated using(private.is_org_member(organization_id));
drop policy if exists "members submit recommendation feedback" on public.recommendation_feedback;
create policy "members submit recommendation feedback" on public.recommendation_feedback for insert to authenticated with check(private.is_org_member(organization_id) and created_by=(select auth.uid()));

alter table public.organization_settings add column if not exists services text[] not null default '{}';
alter table public.organization_settings add column if not exists current_challenges text[] not null default '{}';
alter table public.organization_settings alter column analysis_interval_hours set default 1;
update public.organization_settings set analysis_interval_hours=1 where analysis_interval_hours=24;

create index if not exists recommendations_org_published_idx on public.recommendations(organization_id,published_at desc) where status='published';
create index if not exists operations_feed_org_published_idx on public.operations_feed(organization_id,published_at desc);
create index if not exists tasks_org_due_idx on public.tasks(organization_id,due_at) where status not in ('completed','cancelled');
create index if not exists opportunities_org_followup_idx on public.opportunities(organization_id,next_follow_up_at) where stage not in ('won','lost','dormant');

CREATE OR REPLACE FUNCTION private.run_nodus_cycle(p_organization_id uuid, p_trigger_type text DEFAULT 'scheduled'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
declare
  v_cycle uuid;
  v_finding record;
  v_recommendation uuid;
  v_task uuid;
  v_feedback numeric;
  v_base integer;
  v_score integer;
  v_priority text;
  v_created integer := 0;
  v_skipped integer := 0;
  v_tasks integer := 0;
  v_clients integer := 0;
  v_projects integer := 0;
  v_opportunities integer := 0;
  v_memory jsonb;
  v_counts jsonb;
  v_agent text;
  v_result jsonb;
  v_now timestamptz := now();
begin
  if not exists (
    select 1 from public.organizations o
    where o.id = p_organization_id and o.access_status <> 'suspended'
  ) then
    raise exception 'Organization is unavailable';
  end if;
  if p_trigger_type not in ('scheduled','event','manual','demo') then
    raise exception 'Invalid cycle trigger';
  end if;

  insert into public.orchestration_cycles
    (organization_id, trigger_type, status, current_stage, started_at)
  values (p_organization_id, p_trigger_type, 'running', 'memory', v_now)
  returning id into v_cycle;

  select jsonb_build_object(
    'captured_at', v_now,
    'clients', coalesce((select jsonb_agg(to_jsonb(x) order by x.updated_at desc) from
      (select id,name,company,status,last_interaction_at,created_at,updated_at from public.clients
       where organization_id=p_organization_id order by updated_at desc limit 100) x),'[]'::jsonb),
    'projects', coalesce((select jsonb_agg(to_jsonb(x) order by x.updated_at desc) from
      (select id,client_id,name,status,due_at,last_progress_at,created_at,updated_at from public.projects
       where organization_id=p_organization_id order by updated_at desc limit 100) x),'[]'::jsonb),
    'tasks', coalesce((select jsonb_agg(to_jsonb(x) order by x.updated_at desc) from
      (select id,project_id,client_id,title,status,priority,due_at,completed_at,created_at,updated_at from public.tasks
       where organization_id=p_organization_id order by updated_at desc limit 200) x),'[]'::jsonb),
    'opportunities', coalesce((select jsonb_agg(to_jsonb(x) order by x.updated_at desc) from
      (select id,client_id,project_id,title,stage,opportunity_type,estimated_value,currency,last_activity_at,next_follow_up_at,created_at,updated_at from public.opportunities
       where organization_id=p_organization_id order by updated_at desc limit 200) x),'[]'::jsonb)
  ) into v_memory;

  select jsonb_build_object(
    'clients',(select count(*) from public.clients where organization_id=p_organization_id),
    'projects',(select count(*) from public.projects where organization_id=p_organization_id),
    'tasks',(select count(*) from public.tasks where organization_id=p_organization_id),
    'opportunities',(select count(*) from public.opportunities where organization_id=p_organization_id)
  ) into v_counts;
  select (v_counts->>'clients')::int,(v_counts->>'projects')::int,
         (v_counts->>'tasks')::int,(v_counts->>'opportunities')::int
    into v_clients,v_projects,v_tasks,v_opportunities;

  insert into public.business_memory_snapshots
    (organization_id,cycle_id,snapshot,snapshot_hash,source_counts)
  values (p_organization_id,v_cycle,v_memory,md5(v_memory::text),v_counts);

  update public.orchestration_cycles set current_stage='opportunities_and_risks'
    where id=v_cycle;

  for v_finding in
    select * from (
      select 'overdue_task'::text finding_type, t.id source_id, 'tasks'::text source_table,
        'due_at'::text source_field, to_jsonb(t.due_at) observed_value,
        'Task overdue: '||t.title title,
        'The task is still open and its due date has passed. This is a recorded delivery obligation, not an inferred client sentiment.' rationale,
        'Review the task, update its due date or complete it, and record the outcome.' suggested_action,
        case when t.priority='urgent' then 'urgent' when t.priority='high' then 'high' else 'medium' end priority,
        0.97::numeric confidence, case when t.priority='urgent' then 88 else 72 end base_score
      from public.tasks t
      where t.organization_id=p_organization_id and t.status in ('open','in_progress','blocked')
        and t.due_at is not null and t.due_at < v_now
      union all
      select 'neglected_client', c.id, 'clients', 'last_interaction_at',
        to_jsonb(coalesce(c.last_interaction_at,c.created_at)),
        'Client needs attention: '||coalesce(c.company,c.name),
        'No interaction is recorded within the configured client attention window. Missing records do not prove that no contact occurred.',
        'Confirm the latest client interaction and record the next account action.',
        'high', 0.91::numeric, 78
      from public.clients c
      join public.organization_settings s on s.organization_id=c.organization_id
      where c.organization_id=p_organization_id and c.status='active'
        and coalesce(c.last_interaction_at,c.created_at) < v_now - make_interval(days=>s.neglected_client_days)
      union all
      select 'stalled_project', p.id, 'projects', 'last_progress_at',
        to_jsonb(coalesce(p.last_progress_at,p.created_at)),
        'Project has stalled: '||p.name,
        'No progress update is recorded within the configured project interval. The system cannot infer unrecorded work.',
        'Confirm project status, record the latest progress and assign the next milestone.',
        'high', 0.93::numeric, 80
      from public.projects p
      join public.organization_settings s on s.organization_id=p.organization_id
      where p.organization_id=p_organization_id and p.status='active'
        and coalesce(p.last_progress_at,p.created_at) < v_now - make_interval(days=>s.stalled_project_days)
      union all
      select 'overdue_opportunity_followup', o.id, 'opportunities', 'next_follow_up_at',
        to_jsonb(o.next_follow_up_at),
        'Opportunity follow-up overdue: '||o.title,
        'The recorded follow-up date has passed while the opportunity remains open.',
        'Review the opportunity and record the next accountable follow-up date.',
        'urgent', 0.98::numeric, 92
      from public.opportunities o
      where o.organization_id=p_organization_id
        and o.stage not in ('won','lost','dormant')
        and o.next_follow_up_at is not null and o.next_follow_up_at < v_now
      union all
      select 'opportunity_no_next_step', o.id, 'opportunities', 'next_follow_up_at',
        jsonb_build_object('next_follow_up_at',o.next_follow_up_at,'last_activity_at',o.last_activity_at),
        'Opportunity has no scheduled next step: '||o.title,
        'The opportunity is open but has no next follow-up date recorded.',
        'Set an owner and a dated next step after confirming the current opportunity state.',
        'medium', 0.88::numeric, 68
      from public.opportunities o
      where o.organization_id=p_organization_id
        and o.stage not in ('won','lost','dormant')
        and o.next_follow_up_at is null
    ) findings
    order by base_score desc, title
  loop
    if exists (
      select 1 from public.recommendations r
      where r.organization_id=p_organization_id
        and r.source_finding_type=v_finding.finding_type
        and r.source_finding_id=v_finding.source_id::text
        and r.created_at > v_now - interval '20 hours'
        and r.status in ('verified','published','pending_verification')
    ) then
      v_skipped := v_skipped + 1;
      continue;
    end if;

    select coalesce(
      sum(case f.feedback_status
        when 'accepted' then 4
        when 'completed' then 8
        when 'rejected' then -8
        when 'ignored' then -2
        else 0 end),0
    ) into v_feedback
    from public.recommendation_feedback f
    join public.recommendations prior on prior.id=f.recommendation_id
    where f.organization_id=p_organization_id
      and prior.source_finding_type=v_finding.finding_type
      and f.created_at > v_now - interval '90 days';

    v_score := greatest(0,least(100,v_finding.base_score + v_feedback::integer));
    v_priority := case when v_score>=90 then 'urgent' when v_score>=78 then 'high'
      when v_score>=55 then 'medium' else 'low' end;

    -- Verification is a fresh database predicate, not a model assertion.
    if v_finding.finding_type='overdue_task' and not exists (
      select 1 from public.tasks t where t.id=v_finding.source_id
        and t.organization_id=p_organization_id and t.status in ('open','in_progress','blocked')
        and t.due_at < v_now
    ) then v_skipped:=v_skipped+1; continue; end if;
    if v_finding.finding_type='neglected_client' and not exists (
      select 1 from public.clients c join public.organization_settings s using(organization_id)
      where c.id=v_finding.source_id and c.organization_id=p_organization_id and c.status='active'
        and coalesce(c.last_interaction_at,c.created_at)<v_now-make_interval(days=>s.neglected_client_days)
    ) then v_skipped:=v_skipped+1; continue; end if;
    if v_finding.finding_type='stalled_project' and not exists (
      select 1 from public.projects p join public.organization_settings s using(organization_id)
      where p.id=v_finding.source_id and p.organization_id=p_organization_id and p.status='active'
        and coalesce(p.last_progress_at,p.created_at)<v_now-make_interval(days=>s.stalled_project_days)
    ) then v_skipped:=v_skipped+1; continue; end if;
    if v_finding.finding_type='overdue_opportunity_followup' and not exists (
      select 1 from public.opportunities o where o.id=v_finding.source_id
        and o.organization_id=p_organization_id and o.stage not in ('won','lost','dormant')
        and o.next_follow_up_at<v_now
    ) then v_skipped:=v_skipped+1; continue; end if;
    if v_finding.finding_type='opportunity_no_next_step' and not exists (
      select 1 from public.opportunities o where o.id=v_finding.source_id
        and o.organization_id=p_organization_id and o.stage not in ('won','lost','dormant')
        and o.next_follow_up_at is null
    ) then v_skipped:=v_skipped+1; continue; end if;

    insert into public.recommendations (
      organization_id,cycle_id,title,rationale,suggested_action,priority,confidence,
      confidence_basis,status,source_finding_type,source_finding_id,verification_result,
      published_at,priority_score
    ) values (
      p_organization_id,v_cycle,v_finding.title,v_finding.rationale,v_finding.suggested_action,
      v_priority,v_finding.confidence,
      jsonb_build_object('method','deterministic rule','base_score',v_finding.base_score,
        'feedback_adjustment',v_feedback,'feedback_window_days',90),
      'published',v_finding.finding_type,v_finding.source_id::text,
      jsonb_build_object('status','verified','verified_at',v_now,'method','fresh SQL predicate',
        'source_table',v_finding.source_table,'source_id',v_finding.source_id,
        'source_field',v_finding.source_field),
      v_now,v_score
    ) returning id into v_recommendation;

    insert into public.recommendation_evidence
      (recommendation_id,organization_id,source_table,source_id,source_field,observed_value,observed_at,explanation)
    values (v_recommendation,p_organization_id,v_finding.source_table,v_finding.source_id,
      v_finding.source_field,v_finding.observed_value,v_now,
      'Captured from the organization record and rechecked immediately before publication.');

    insert into public.operations_feed (organization_id,recommendation_id,feed_type,published_at)
    values (p_organization_id,v_recommendation,
      case when v_finding.finding_type in ('neglected_client','stalled_project','overdue_task') then 'risk' else 'opportunity' end,
      v_now);
    v_created := v_created + 1;
  end loop;

  update public.orchestration_cycles set current_stage='agent_receipts'
    where id=v_cycle;

  foreach v_agent in array array['memory','opportunity','risk','recommendation','verification']
  loop
    insert into public.agent_tasks
      (organization_id,cycle_id,agent_name,objective,input_refs,input_hash,output_hash,status,attempt,max_attempts,started_at,completed_at)
    values (p_organization_id,v_cycle,v_agent,
      case v_agent
        when 'memory' then 'Capture a versioned business memory snapshot from organization records.'
        when 'opportunity' then 'Identify actionable opportunity signals from recorded opportunities.'
        when 'risk' then 'Detect overdue work, neglected clients and stalled projects.'
        when 'recommendation' then 'Prioritize evidence-backed recommendations using historical feedback.'
        else 'Recheck source predicates and publish only verified recommendations.' end,
      jsonb_build_array('business_memory_snapshots','clients','projects','tasks','opportunities'),
      md5(v_memory::text),md5(v_cycle::text||v_agent||v_created::text),
      'completed',1,1,v_now,v_now
    ) returning id into v_task;
    insert into public.agent_runs
      (organization_id,cycle_id,agent_task_id,agent_name,agent_version,result,receipt)
    values (p_organization_id,v_cycle,v_task,v_agent,'1.0.0',
      jsonb_build_object('recommendations_created',v_created,'recommendations_deduplicated',v_skipped,
        'source_counts',v_counts),
      jsonb_build_object('status','completed','deterministic',true,'cycle_id',v_cycle,'completed_at',v_now));
  end loop;

  update public.orchestration_cycles
    set status='completed',current_stage='published',completed_at=now(),
      executive_summary=format('Captured %s clients, %s projects, %s tasks and %s opportunities. Published %s verified recommendations; deduplicated %s recent findings.',
        v_clients,v_projects,v_tasks,v_opportunities,v_created,v_skipped)
    where id=v_cycle;

  insert into public.events (organization_id,entity_type,event_type,payload)
  values (p_organization_id,'orchestration_cycle','intelligence_cycle_completed',
    jsonb_build_object('cycle_id',v_cycle,'recommendations_created',v_created,'recommendations_deduplicated',v_skipped));

  return jsonb_build_object('cycle_id',v_cycle,'status','completed',
    'recommendations_created',v_created,'recommendations_deduplicated',v_skipped,
    'source_counts',v_counts);
exception when others then
  if v_cycle is not null then
    update public.orchestration_cycles set status='failed',current_stage='failed',
      completed_at=now(),error=jsonb_build_object('message',sqlerrm)
    where id=v_cycle;
  end if;
  raise;
end;
$function$

CREATE OR REPLACE FUNCTION private.run_all_nodus_cycles()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
declare r record; n integer := 0;
begin
  for r in
    select o.id
    from public.organizations o
    join public.organization_settings s on s.organization_id=o.id
    where s.scheduled_analysis_enabled=true
      and o.access_status<>'suspended'
      and not exists (
        select 1 from public.orchestration_cycles c
        where c.organization_id=o.id and c.status='completed'
          and c.created_at > now()-make_interval(hours=>s.analysis_interval_hours)
      )
  loop
    perform private.run_nodus_cycle(r.id,'scheduled');
    n:=n+1;
  end loop;
  return n;
end;
$function$

CREATE OR REPLACE FUNCTION private.capture_nodus_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
declare row_data jsonb; org_id uuid; entity_id uuid;
begin
  if TG_OP='DELETE' then row_data:=to_jsonb(OLD); else row_data:=to_jsonb(NEW); end if;
  org_id:=(row_data->>'organization_id')::uuid;
  entity_id:=(row_data->>'id')::uuid;
  -- Cascading organization deletion removes its child rows after the parent is gone;
  -- do not try to append an event referencing a tenant that is being deleted.
  if exists(select 1 from public.organizations where id=org_id) then
    insert into public.events (organization_id,entity_type,entity_id,event_type,payload)
    values (org_id,TG_TABLE_NAME,entity_id,TG_TABLE_NAME||'.'||lower(TG_OP),
      jsonb_build_object('record_id',entity_id,'operation',lower(TG_OP),'changed_at',now()));
  end if;
  if TG_OP='DELETE' then return OLD; end if;
  return NEW;
end;
$function$

CREATE OR REPLACE FUNCTION private.enrich_business_memory_snapshot()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
declare enriched jsonb;
begin
  enriched:=new.snapshot || jsonb_build_object(
    'events',coalesce((
      select jsonb_agg(to_jsonb(x) order by x.created_at desc)
      from (
        select entity_type,entity_id,event_type,payload,created_at
        from public.events
        where organization_id=new.organization_id
        order by created_at desc limit 100
      ) x
    ),'[]'::jsonb)
  );
  update public.business_memory_snapshots
    set snapshot=enriched,snapshot_hash=md5(enriched::text),
        source_counts=source_counts || jsonb_build_object(
          'events',(select count(*) from public.events where organization_id=new.organization_id)
        )
    where id=new.id;
  return new;
end;
$function$

CREATE OR REPLACE FUNCTION private.specialize_agent_receipt()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
declare v_memory record; v_opportunities int; v_risks int; v_total int; v_verified int; v_evidence int;
begin
 if new.agent_name='memory' then
  select snapshot_hash,source_counts into v_memory from public.business_memory_snapshots
   where cycle_id=new.cycle_id and organization_id=new.organization_id order by created_at desc limit 1;
  new.result:=jsonb_build_object('snapshot_hash',v_memory.snapshot_hash,'source_counts',v_memory.source_counts);
 elsif new.agent_name='opportunity' then
  select count(*) into v_opportunities from public.recommendations where cycle_id=new.cycle_id and organization_id=new.organization_id and source_finding_type in ('overdue_opportunity_followup','opportunity_no_next_step');
  new.result:=jsonb_build_object('opportunity_findings_published',v_opportunities);
 elsif new.agent_name='risk' then
  select count(*) into v_risks from public.recommendations where cycle_id=new.cycle_id and organization_id=new.organization_id and source_finding_type in ('overdue_task','neglected_client','stalled_project');
  new.result:=jsonb_build_object('risk_findings_published',v_risks);
 elsif new.agent_name='recommendation' then
  select count(*),coalesce(sum(priority_score),0) into v_total,v_opportunities from public.recommendations where cycle_id=new.cycle_id and organization_id=new.organization_id;
  new.result:=jsonb_build_object('recommendations_published',v_total,'aggregate_priority_score',v_opportunities);
 elsif new.agent_name='verification' then
  select count(*) into v_total from public.recommendations where cycle_id=new.cycle_id and organization_id=new.organization_id and status='published';
  select count(*) into v_verified from public.recommendations where cycle_id=new.cycle_id and organization_id=new.organization_id and verification_result->>'status'='verified' and status='published';
  select count(*) into v_evidence from public.recommendation_evidence e join public.recommendations r on r.id=e.recommendation_id where r.cycle_id=new.cycle_id and r.organization_id=new.organization_id;
  new.result:=jsonb_build_object('verified_recommendations',v_verified,'published_recommendations',v_total,'evidence_records',v_evidence,'all_published_outputs_verified',v_verified=v_total and v_evidence=v_total);
 end if;
 new.receipt:=coalesce(new.receipt,'{}'::jsonb)||jsonb_build_object('agent',new.agent_name,'version',new.agent_version,'receipt_status','completed','recorded_at',now());
 return new;
end $function$

CREATE OR REPLACE FUNCTION private.run_nodus_cycle_for_member(p_organization_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
begin
  if auth.uid() is null or not private.is_org_member(p_organization_id) then
    raise exception 'Organization access denied';
  end if;
  return private.run_nodus_cycle(p_organization_id,'manual');
end;
$function$

CREATE OR REPLACE FUNCTION public.run_my_nodus_cycle(p_organization_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'public', 'private'
AS $function$
  select private.run_nodus_cycle_for_member(p_organization_id);
$function$


grant usage on schema private to authenticated;
grant execute on function private.run_nodus_cycle_for_member(uuid) to authenticated;
revoke all on function public.run_my_nodus_cycle(uuid) from public,anon;
grant execute on function public.run_my_nodus_cycle(uuid) to authenticated;

drop trigger if exists nodus_capture_clients on public.clients;
create trigger nodus_capture_clients after insert or update or delete on public.clients for each row execute function private.capture_nodus_change();
drop trigger if exists nodus_capture_projects on public.projects;
create trigger nodus_capture_projects after insert or update or delete on public.projects for each row execute function private.capture_nodus_change();
drop trigger if exists nodus_capture_tasks on public.tasks;
create trigger nodus_capture_tasks after insert or update or delete on public.tasks for each row execute function private.capture_nodus_change();
drop trigger if exists nodus_capture_opportunities on public.opportunities;
create trigger nodus_capture_opportunities after insert or update or delete on public.opportunities for each row execute function private.capture_nodus_change();
drop trigger if exists enrich_nodus_business_memory on public.business_memory_snapshots;
create trigger enrich_nodus_business_memory after insert on public.business_memory_snapshots for each row execute function private.enrich_business_memory_snapshot();
drop trigger if exists specialize_nodus_agent_receipt on public.agent_runs;
create trigger specialize_nodus_agent_receipt before insert on public.agent_runs for each row execute function private.specialize_agent_receipt();

create extension if not exists pg_cron with schema pg_catalog;
do $$
begin
 if exists(select 1 from pg_namespace where nspname='cron') then
  perform cron.unschedule(jobid) from cron.job where jobname='nodus-continuous-intelligence';
  perform cron.schedule('nodus-continuous-intelligence','*/15 * * * *','select private.run_all_nodus_cycles();');
 end if;
end $$;
