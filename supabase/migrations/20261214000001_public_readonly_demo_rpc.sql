create or replace function private.get_nodus_demo_payload()
returns jsonb
language sql stable security definer
set search_path = public, private
as $$
  with demo as (select id,name,industry,plan from public.organizations where slug='nodus-public-demo' limit 1)
  select jsonb_build_object(
    'workspace',jsonb_build_object('name',d.name,'industry',d.industry,'plan',d.plan,'synthetic',true),
    'counts',jsonb_build_object(
      'clients',(select count(*) from public.clients c where c.organization_id=d.id),
      'projects',(select count(*) from public.projects p where p.organization_id=d.id),
      'tasks',(select count(*) from public.tasks t where t.organization_id=d.id),
      'opportunities',(select count(*) from public.opportunities o where o.organization_id=d.id and o.stage not in ('won','lost','dormant'))
    ),
    'clients',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'company',c.company,'status',c.status,'last_interaction_at',c.last_interaction_at) order by c.company) from public.clients c where c.organization_id=d.id),'[]'::jsonb),
    'projects',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'status',p.status,'due_at',p.due_at,'last_progress_at',p.last_progress_at,'client_id',p.client_id) order by p.name) from public.projects p where p.organization_id=d.id),'[]'::jsonb),
    'tasks',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'status',t.status,'priority',t.priority,'due_at',t.due_at,'client_id',t.client_id,'project_id',t.project_id) order by t.due_at) from public.tasks t where t.organization_id=d.id),'[]'::jsonb),
    'opportunities',coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'title',o.title,'stage',o.stage,'opportunity_type',o.opportunity_type,'estimated_value',o.estimated_value,'currency',o.currency,'next_follow_up_at',o.next_follow_up_at,'client_id',o.client_id,'project_id',o.project_id) order by o.updated_at desc) from public.opportunities o where o.organization_id=d.id),'[]'::jsonb),
    'recommendations',coalesce((select jsonb_agg(jsonb_build_object(
      'id',r.id,'title',r.title,'rationale',r.rationale,'suggested_action',r.suggested_action,'priority',r.priority,
      'confidence',r.confidence,'source_finding_type',r.source_finding_type,'source_finding_id',r.source_finding_id,
      'verification_result',r.verification_result,'published_at',r.published_at,'priority_score',r.priority_score,
      'evidence',coalesce((select jsonb_agg(jsonb_build_object('source_table',e.source_table,'source_field',e.source_field,'observed_value',e.observed_value,'explanation',e.explanation,'observed_at',e.observed_at)) from public.recommendation_evidence e where e.recommendation_id=r.id),'[]'::jsonb)
    ) order by r.priority_score desc,r.published_at desc) from public.recommendations r where r.organization_id=d.id and r.status='published'),'[]'::jsonb),
    'memory',(select jsonb_build_object('snapshot_hash',m.snapshot_hash,'source_counts',m.source_counts,'created_at',m.created_at) from public.business_memory_snapshots m where m.organization_id=d.id order by m.created_at desc limit 1)
  ) from demo d;
$$;
grant usage on schema private to anon, authenticated;
grant execute on function private.get_nodus_demo_payload() to anon, authenticated;
create or replace function public.get_nodus_demo_payload()
returns jsonb language sql stable security invoker
set search_path = public, private
as $$ select private.get_nodus_demo_payload(); $$;
revoke all on function public.get_nodus_demo_payload() from public;
grant execute on function public.get_nodus_demo_payload() to anon, authenticated;
-- Internal orchestration entry points must never be callable by browser roles.
revoke execute on function private.run_nodus_cycle(uuid,text) from public, anon, authenticated;
revoke execute on function private.run_all_nodus_cycles() from public, anon, authenticated;
revoke execute on function private.capture_nodus_change() from public, anon, authenticated;
revoke execute on function private.enrich_business_memory_snapshot() from public, anon, authenticated;
revoke execute on function private.specialize_agent_receipt() from public, anon, authenticated;
revoke execute on function private.run_nodus_cycle_for_member(uuid) from public, anon;
grant execute on function private.run_nodus_cycle_for_member(uuid) to authenticated;
revoke execute on function private.get_nodus_demo_payload() from public;
grant execute on function private.get_nodus_demo_payload() to anon, authenticated;
