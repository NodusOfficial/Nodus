-- NODUS event-driven intelligence and durable operational assets.
create table if not exists public.operational_assets (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 asset_type text not null check (asset_type in ('COMMITMENT_MAP','EXECUTION_QUEUE','RISK_REGISTER','OUTCOME_LEDGER','OPERATIONAL_MEMORY')),
 title text not null,
 content jsonb not null default '{}'::jsonb,
 confidence numeric null check (confidence is null or (confidence >= 0 and confidence <= 1)),
 generated_by text not null default 'nodus_orchestration_core',
 generation_version text not null default '1.0.0',
 source_refs jsonb not null default '{}'::jsonb,
 updated_at timestamptz not null default now(),
 created_at timestamptz not null default now(),
 unique (organization_id, asset_type)
);
create index if not exists operational_assets_org_updated_idx on public.operational_assets (organization_id, updated_at desc);
alter table public.operational_assets enable row level security;
drop policy if exists "members read operational assets" on public.operational_assets;
create policy "members read operational assets" on public.operational_assets for select to authenticated using (private.is_org_member(organization_id));
grant select on public.operational_assets to authenticated;

create or replace function private.refresh_operational_assets(p_organization_id uuid,p_cycle_id uuid,p_event_id uuid default null,p_signal_text text default null)
returns jsonb language plpgsql security definer set search_path=public,private as $$
declare v_sources jsonb:=jsonb_build_object('cycle_id',p_cycle_id,'event_id',p_event_id); v_assets text[]:=array['COMMITMENT_MAP','EXECUTION_QUEUE','RISK_REGISTER','OUTCOME_LEDGER','OPERATIONAL_MEMORY']; v_type text; v_title text; v_content jsonb;
begin
 if not exists(select 1 from public.orchestration_cycles c where c.id=p_cycle_id and c.organization_id=p_organization_id) then raise exception 'Orchestration cycle not found for organization'; end if;
 foreach v_type in array v_assets loop
  v_title:=case v_type when 'COMMITMENT_MAP' then 'Commitment Map' when 'EXECUTION_QUEUE' then 'Execution Queue' when 'RISK_REGISTER' then 'Risk Register' when 'OUTCOME_LEDGER' then 'Outcome Ledger' else 'Operational Memory' end;
  if v_type='COMMITMENT_MAP' then
   v_content:=jsonb_build_object('generated_at',now(),'signal',p_signal_text,
    'commitments',coalesce((select jsonb_agg(to_jsonb(x) order by x.updated_at desc) from (select id,title,description,client_id,project_id,opportunity_id,owner,business_impact,deadline,status,required_action,value_amount,currency,updated_at from public.commitments where organization_id=p_organization_id order by updated_at desc limit 250) x),'[]'::jsonb),
    'clients',coalesce((select jsonb_agg(to_jsonb(x) order by x.updated_at desc) from (select id,name,company,status from public.clients where organization_id=p_organization_id order by updated_at desc limit 250) x),'[]'::jsonb),
    'opportunities',coalesce((select jsonb_agg(to_jsonb(x) order by x.updated_at desc) from (select id,title,stage,client_id,project_id,estimated_value,currency from public.opportunities where organization_id=p_organization_id order by updated_at desc limit 250) x),'[]'::jsonb));
  elsif v_type='EXECUTION_QUEUE' then
   v_content:=jsonb_build_object('generated_at',now(),
    'tasks',coalesce((select jsonb_agg(to_jsonb(x) order by x.priority desc,x.due_at asc nulls last) from (select id,title,description,status,priority,due_at,client_id,project_id from public.tasks where organization_id=p_organization_id and status not in ('completed','cancelled') order by due_at asc nulls last limit 250) x),'[]'::jsonb),
    'commitments',coalesce((select jsonb_agg(to_jsonb(x) order by x.deadline asc nulls last) from (select id,title,status,owner,deadline,business_impact,required_action from public.commitments where organization_id=p_organization_id and status not in ('completed','verified','cancelled') order by deadline asc nulls last limit 250) x),'[]'::jsonb),
    'worker_tasks',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select id,agent_name,objective,status,created_at,completed_at,error from public.agent_tasks where organization_id=p_organization_id and cycle_id=p_cycle_id order by created_at) x),'[]'::jsonb));
  elsif v_type='RISK_REGISTER' then
   v_content:=jsonb_build_object('generated_at',now(),
    'verified_findings',coalesce((select jsonb_agg(to_jsonb(x) order by x.priority_score desc) from (select id,title,rationale,priority,priority_score,source_finding_type,source_finding_id,verification_result,published_at from public.recommendations where organization_id=p_organization_id and status='published' order by priority_score desc,published_at desc limit 250) x),'[]'::jsonb),
    'blocked_or_overdue_commitments',coalesce((select jsonb_agg(to_jsonb(x) order by x.deadline asc nulls last) from (select id,title,status,business_impact,deadline,owner,required_action from public.commitments where organization_id=p_organization_id and status not in ('completed','verified','cancelled') and (status='blocked' or (deadline is not null and deadline<now())) order by deadline asc nulls last limit 250) x),'[]'::jsonb),
    'incoming_signal',case when p_signal_text is null then null else jsonb_build_object('text',p_signal_text,'assessment_status','unassessed','note','A user signal is not a verified business fact. Specialist review and source evidence are required.') end);
  elsif v_type='OUTCOME_LEDGER' then
   v_content:=jsonb_build_object('generated_at',now(),
    'commitment_outcomes',coalesce((select jsonb_agg(to_jsonb(x) order by x.occurred_at desc) from (select id,commitment_id,outcome,result,revenue_impact,value_amount,currency,evidence_note,verification_status,occurred_at from public.commitment_outcomes where organization_id=p_organization_id order by occurred_at desc limit 500) x),'[]'::jsonb),
    'recommendation_outcomes',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select id,recommendation_id,outcome,note,created_at from public.recommendation_outcomes where organization_id=p_organization_id order by created_at desc limit 500) x),'[]'::jsonb));
  else
   v_content:=jsonb_build_object('generated_at',now(),'signal',p_signal_text,
    'business_memory',coalesce((select snapshot from public.business_memory_snapshots where organization_id=p_organization_id order by created_at desc limit 1),'{}'::jsonb),
    'recent_events',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select id,entity_type,entity_id,event_type,payload,created_at from public.events where organization_id=p_organization_id order by created_at desc limit 100) x),'[]'::jsonb),
    'recent_conversation',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select id,role,content,metadata,created_at from public.intelligence_messages where organization_id=p_organization_id order by created_at desc limit 50) x),'[]'::jsonb));
  end if;
  insert into public.operational_assets(organization_id,asset_type,title,content,confidence,generated_by,generation_version,source_refs,updated_at)
  values(p_organization_id,v_type,v_title,v_content,null,'nodus_orchestration_core','1.0.0',v_sources,now())
  on conflict(organization_id,asset_type) do update set title=excluded.title,content=excluded.content,confidence=null,generated_by=excluded.generated_by,generation_version=excluded.generation_version,source_refs=excluded.source_refs,updated_at=now();
 end loop;
 return jsonb_build_object('assets_generated',to_jsonb(v_assets),'source_refs',v_sources);
end; $$;

create or replace function public.process_intelligence_signal(p_organization_id uuid,p_message text,p_conversation_id uuid default null)
returns jsonb language plpgsql security definer set search_path=public,private as $$
declare v_user uuid:=auth.uid(); v_conversation uuid; v_message uuid; v_event uuid; v_cycle_result jsonb; v_cycle uuid; v_asset_result jsonb; v_workers jsonb;
begin
 if v_user is null or not private.is_org_member(p_organization_id) then raise exception 'Organization access denied'; end if;
 if length(trim(coalesce(p_message,'')))<3 or length(p_message)>5000 then raise exception 'Signal must contain between 3 and 5000 characters'; end if;
 if p_conversation_id is null then
  insert into public.intelligence_conversations(organization_id,created_by,title) values(p_organization_id,v_user,left(trim(p_message),90)) returning id into v_conversation;
 else
  select id into v_conversation from public.intelligence_conversations where id=p_conversation_id and organization_id=p_organization_id and status='open';
  if v_conversation is null then raise exception 'Conversation not found or closed'; end if;
 end if;
 insert into public.intelligence_messages(organization_id,conversation_id,user_id,role,content,metadata)
 values(p_organization_id,v_conversation,v_user,'user',trim(p_message),jsonb_build_object('input_type','user_signal','source','intelligence_console')) returning id into v_message;
 insert into public.events(organization_id,actor_user_id,entity_type,entity_id,event_type,payload)
 values(p_organization_id,v_user,'intelligence_conversation',v_conversation,'user_signal_captured',jsonb_build_object('message_id',v_message,'message',trim(p_message),'source','intelligence_console')) returning id into v_event;
 v_cycle_result:=private.run_nodus_cycle(p_organization_id,'event');
 v_cycle:=(v_cycle_result->>'cycle_id')::uuid;
 update public.orchestration_cycles set trigger_event_id=v_event where id=v_cycle and organization_id=p_organization_id;
 v_asset_result:=private.refresh_operational_assets(p_organization_id,v_cycle,v_event,trim(p_message));
 select coalesce(jsonb_agg(jsonb_build_object('worker',agent_name,'task_id',id,'status',status) order by created_at),'[]'::jsonb) into v_workers
 from public.agent_tasks where organization_id=p_organization_id and cycle_id=v_cycle;
 insert into public.intelligence_messages(organization_id,conversation_id,role,content,metadata)
 values(p_organization_id,v_conversation,'assistant','Signal recorded. NODUS updated the organization state, ran its deterministic specialist workers, and generated five persistent operational assets. Any unverified signal remains explicitly unassessed.',
 jsonb_build_object('cycle_id',v_cycle,'workers',v_workers,'assets',v_asset_result->'assets_generated'));
 update public.intelligence_conversations set updated_at=now() where id=v_conversation;
 return jsonb_build_object('conversation_id',v_conversation,'cycle_id',v_cycle,'workers_triggered',v_workers,'assets_generated',v_asset_result->'assets_generated','commitments_created','[]'::jsonb,'signal_event_id',v_event,'status','completed');
end; $$;

create or replace function public.regenerate_operational_assets(p_organization_id uuid)
returns jsonb language plpgsql security definer set search_path=public,private as $$
declare v_user uuid:=auth.uid(); v_cycle_result jsonb; v_cycle uuid; v_assets jsonb;
begin
 if v_user is null or not private.is_org_member(p_organization_id) then raise exception 'Organization access denied'; end if;
 v_cycle_result:=private.run_nodus_cycle(p_organization_id,'manual');
 v_cycle:=(v_cycle_result->>'cycle_id')::uuid;
 v_assets:=private.refresh_operational_assets(p_organization_id,v_cycle,null,null);
 return jsonb_build_object('cycle_id',v_cycle,'status','completed','assets_generated',v_assets->'assets_generated','source_counts',v_cycle_result->'source_counts');
end; $$;

revoke all on function public.process_intelligence_signal(uuid,text,uuid) from public,anon;
revoke all on function public.regenerate_operational_assets(uuid) from public,anon;
grant execute on function public.process_intelligence_signal(uuid,text,uuid) to authenticated;
grant execute on function public.regenerate_operational_assets(uuid) to authenticated;
