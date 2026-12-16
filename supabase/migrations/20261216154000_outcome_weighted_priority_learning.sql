-- Learn from unique recommendation dispositions and scored real-world outcomes.
-- Small samples do not change priority; repeated clicks cannot multiply the signal.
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
  v_feedback_count integer := 0;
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

    with latest_feedback as (
      select distinct on (f.recommendation_id)
        f.recommendation_id,f.feedback_status
      from public.recommendation_feedback f
      where f.organization_id=p_organization_id
        and f.created_at > v_now - interval '90 days'
      order by f.recommendation_id,f.created_at desc,f.id desc
    ), latest_scored as (
      select distinct on (o.recommendation_id)
        o.recommendation_id,o.prediction_correct
      from public.recommendation_outcomes o
      where o.organization_id=p_organization_id
        and o.prediction_correct is not null
        and coalesce(o.outcome_observed_at,o.created_at) > v_now - interval '90 days'
      order by o.recommendation_id,o.outcome_observed_at desc nulls last,o.created_at desc
    ), observed_signals as (
      select prior.id,
        case feedback.feedback_status
          when 'accepted' then 1.0
          when 'completed' then 1.0
          when 'rejected' then -1.0
          when 'ignored' then -0.25
          else null end as operator_signal,
        case when scored.prediction_correct is true then 1.0
          when scored.prediction_correct is false then -1.0
          else null end as prediction_signal
      from public.recommendations prior
      left join latest_feedback feedback on feedback.recommendation_id=prior.id
      left join latest_scored scored on scored.recommendation_id=prior.id
      where prior.organization_id=p_organization_id
        and prior.source_finding_type=v_finding.finding_type
        and (feedback.recommendation_id is not null or scored.recommendation_id is not null)
    )
    select count(*)::integer,
      coalesce(round(avg(
        (coalesce(operator_signal,0)*0.5 + coalesce(prediction_signal,0)*0.5)::numeric
      )*8),0)
    into v_feedback_count,v_feedback
    from observed_signals;

    -- Do not adapt from fewer than five distinct recommendations.
    -- The bounded mean combines operator disposition with independently scored outcomes.
    if v_feedback_count<5 then v_feedback:=0; end if;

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
        'feedback_adjustment',v_feedback,'feedback_observations',v_feedback_count,
        'feedback_minimum_sample',5,'feedback_window_days',90,
        'feedback_policy','latest disposition and latest scored outcome per recommendation; bounded mean adjustment'),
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
$function$;
