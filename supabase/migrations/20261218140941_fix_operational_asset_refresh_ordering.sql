create or replace function private.refresh_operational_assets(
  p_organization_id uuid,
  p_cycle_id uuid,
  p_event_id uuid default null,
  p_signal_text text default null
)
returns jsonb
language plpgsql
security definer
set search_path to pg_catalog,public,private
as $function$
declare
  v_sources jsonb := jsonb_build_object('cycle_id',p_cycle_id,'event_id',p_event_id);
  v_assets text[] := array['COMMITMENT_MAP','EXECUTION_QUEUE','RISK_REGISTER','OUTCOME_LEDGER','OPERATIONAL_MEMORY'];
  v_type text;
  v_title text;
  v_content jsonb;
begin
  if not exists(select 1 from public.orchestration_cycles c
    where c.id=p_cycle_id and c.organization_id=p_organization_id) then
    raise exception 'Orchestration cycle not found for organization';
  end if;

  foreach v_type in array v_assets loop
    v_title := case v_type
      when 'COMMITMENT_MAP' then 'Commitment Map'
      when 'EXECUTION_QUEUE' then 'Execution Queue'
      when 'RISK_REGISTER' then 'Risk Register'
      when 'OUTCOME_LEDGER' then 'Outcome Ledger'
      else 'Operational Memory' end;

    if v_type='COMMITMENT_MAP' then
      v_content := jsonb_build_object(
        'generated_at',now(),'signal',p_signal_text,
        'commitments',coalesce((select jsonb_agg(to_jsonb(x) order by x.updated_at desc)
          from (select id,title,description,client_id,project_id,opportunity_id,owner,business_impact,
            deadline,status,required_action,value_amount,currency,updated_at
            from public.commitments where organization_id=p_organization_id
            order by updated_at desc limit 250) x),'[]'::jsonb),
        'clients',coalesce((select jsonb_agg(to_jsonb(x) order by x.updated_at desc)
          from (select id,name,company,status,updated_at from public.clients
            where organization_id=p_organization_id order by updated_at desc limit 250) x),'[]'::jsonb),
        'opportunities',coalesce((select jsonb_agg(to_jsonb(x) order by x.updated_at desc)
          from (select id,title,stage,client_id,project_id,estimated_value,currency,updated_at
            from public.opportunities where organization_id=p_organization_id
            order by updated_at desc limit 250) x),'[]'::jsonb)
      );
    elsif v_type='EXECUTION_QUEUE' then
      v_content := jsonb_build_object(
        'generated_at',now(),
        'tasks',coalesce((select jsonb_agg(to_jsonb(x) order by x.priority desc,x.due_at asc nulls last)
          from (select id,title,description,status,priority,due_at,client_id,project_id
            from public.tasks where organization_id=p_organization_id
            and status not in ('completed','cancelled') order by due_at asc nulls last limit 250) x),'[]'::jsonb),
        'commitments',coalesce((select jsonb_agg(to_jsonb(x) order by x.deadline asc nulls last)
          from (select id,title,status,owner,deadline,business_impact,required_action
            from public.commitments where organization_id=p_organization_id
            and status not in ('completed','verified','cancelled')
            order by deadline asc nulls last limit 250) x),'[]'::jsonb),
        'worker_tasks',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc)
          from (select id,agent_name,objective,status,created_at,completed_at,error
            from public.agent_tasks where organization_id=p_organization_id and cycle_id=p_cycle_id
            order by created_at) x),'[]'::jsonb)
      );
    elsif v_type='RISK_REGISTER' then
      v_content := jsonb_build_object(
        'generated_at',now(),
        'verified_findings',coalesce((select jsonb_agg(to_jsonb(x) order by x.priority_score desc)
          from (select id,title,rationale,priority,priority_score,source_finding_type,
            source_finding_id,verification_result,published_at
            from public.recommendations where organization_id=p_organization_id
            and status='published' order by priority_score desc,published_at desc limit 250) x),'[]'::jsonb),
        'blocked_or_overdue_commitments',coalesce((select jsonb_agg(to_jsonb(x) order by x.deadline asc nulls last)
          from (select id,title,status,business_impact,deadline,owner,required_action
            from public.commitments where organization_id=p_organization_id
            and status not in ('completed','verified','cancelled')
            and (status='blocked' or (deadline is not null and deadline < now()))
            order by deadline asc nulls last limit 250) x),'[]'::jsonb),
        'incoming_signal',case when p_signal_text is null then null else
          jsonb_build_object('text',p_signal_text,'assessment_status','unassessed',
            'note','A user signal is not a verified business fact. Specialist review and source evidence are required.') end
      );
    elsif v_type='OUTCOME_LEDGER' then
      v_content := jsonb_build_object(
        'generated_at',now(),
        'commitment_outcomes',coalesce((select jsonb_agg(to_jsonb(x) order by x.occurred_at desc)
          from (select id,commitment_id,outcome,result,revenue_impact,value_amount,currency,
            evidence_note,verification_status,occurred_at
            from public.commitment_outcomes where organization_id=p_organization_id
            order by occurred_at desc limit 500) x),'[]'::jsonb),
        'recommendation_outcomes',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc)
          from (select id,recommendation_id,outcome,note,created_at
            from public.recommendation_outcomes where organization_id=p_organization_id
            order by created_at desc limit 500) x),'[]'::jsonb)
      );
    else
      v_content := jsonb_build_object(
        'generated_at',now(),'signal',p_signal_text,
        'business_memory',coalesce((select snapshot from public.business_memory_snapshots
          where organization_id=p_organization_id order by created_at desc limit 1),'{}'::jsonb),
        'recent_events',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc)
          from (select id,entity_type,entity_id,event_type,payload,created_at
            from public.events where organization_id=p_organization_id
            order by created_at desc limit 100) x),'[]'::jsonb),
        'recent_conversation',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc)
          from (select id,role,content,metadata,created_at
            from public.intelligence_messages where organization_id=p_organization_id
            order by created_at desc limit 50) x),'[]'::jsonb)
      );
    end if;

    insert into public.operational_assets
      (organization_id,asset_type,title,content,confidence,generated_by,generation_version,source_refs,updated_at)
    values
      (p_organization_id,v_type,v_title,v_content,null,'nodus_orchestration_core','1.0.1',v_sources,now())
    on conflict (organization_id,asset_type) do update set
      title=excluded.title,content=excluded.content,confidence=null,
      generated_by=excluded.generated_by,generation_version=excluded.generation_version,
      source_refs=excluded.source_refs,updated_at=now();
  end loop;

  return jsonb_build_object('assets_generated',to_jsonb(v_assets),'source_refs',v_sources);
end;
$function$;

revoke all on function private.refresh_operational_assets(uuid,uuid,uuid,text) from public,anon,authenticated;
