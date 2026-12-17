-- Aurelis L1 internal task execution: explicit administrator approval only.
alter table public.aurelis_action_proposals
  drop constraint if exists aurelis_action_proposals_status_check;
alter table public.aurelis_action_proposals
  add constraint aurelis_action_proposals_status_check
  check (status in ('proposed','waiting_approval','blocked','executed'));

alter table public.aurelis_action_proposals
  drop constraint if exists aurelis_action_proposals_execution_status_check;
alter table public.aurelis_action_proposals
  add constraint aurelis_action_proposals_execution_status_check
  check (execution_status in ('not_executed','executed'));

alter table public.aurelis_action_proposals
  add column if not exists result_task_id uuid references public.tasks(id) on delete set null,
  add column if not exists executed_by uuid references auth.users(id) on delete set null,
  add column if not exists executed_at timestamptz;

create index if not exists aurelis_action_proposals_result_task_idx
  on public.aurelis_action_proposals(result_task_id);
create index if not exists aurelis_action_proposals_executed_by_idx
  on public.aurelis_action_proposals(executed_by);

create or replace function private.get_aurelis_control_snapshot_for_member(p_organization_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to public, private, pg_temp
as $function$
declare
  v_policy jsonb;
  v_proposals jsonb;
  v_events jsonb;
begin
  if auth.uid() is null or not private.is_org_member(p_organization_id) then
    raise exception 'Organization access denied';
  end if;

  select jsonb_build_object(
    'pause_all', pause_all,
    'allowed_l2_actions', to_jsonb(allowed_l2_actions),
    'blocked_action_types', to_jsonb(blocked_action_types),
    'max_l2_per_day', max_l2_per_day,
    'updated_at', updated_at
  ) into v_policy
  from public.aurelis_control_policies
  where organization_id = p_organization_id;

  if v_policy is null then
    v_policy := jsonb_build_object(
      'pause_all', true,
      'allowed_l2_actions', '[]'::jsonb,
      'blocked_action_types', '[]'::jsonb,
      'max_l2_per_day', 0,
      'updated_at', null
    );
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'action_type', action_type, 'autonomy_tier', autonomy_tier,
    'title', title, 'rationale', rationale, 'policy_decision', policy_decision,
    'policy_reason', policy_reason, 'status', status,
    'execution_status', execution_status, 'evidence_status', evidence_status,
    'evidence_refs', evidence_refs, 'result_task_id', result_task_id,
    'executed_at', executed_at, 'executed_by', executed_by, 'created_at', created_at
  ) order by created_at desc), '[]'::jsonb)
  into v_proposals
  from (
    select * from public.aurelis_action_proposals
    where organization_id = p_organization_id
    order by created_at desc limit 50
  ) p;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'actor_user_id', actor_user_id, 'event_type', event_type,
    'entity_type', entity_type, 'entity_id', entity_id, 'details', details,
    'created_at', created_at
  ) order by created_at desc), '[]'::jsonb)
  into v_events
  from (
    select * from public.aurelis_control_events
    where organization_id = p_organization_id
    order by created_at desc limit 50
  ) e;

  return jsonb_build_object(
    'policy', v_policy,
    'proposals', v_proposals,
    'audit_events', v_events,
    'execution_status', 'internal_L1_task_only_with_admin_approval',
    'evidence_boundary', 'Evidence references are retained but not independently authenticated by this control plane.'
  );
end;
$function$;

create or replace function private.execute_aurelis_internal_task_for_admin(
  p_organization_id uuid,
  p_proposal_id uuid
) returns jsonb
language plpgsql
security definer
set search_path to public, private, pg_temp
as $function$
declare
  v_proposal public.aurelis_action_proposals%rowtype;
  v_task_id uuid;
  v_task_title text;
  v_description text;
  v_priority text;
  v_pause_all boolean := true;
  v_blocked text[] := '{}'::text[];
  v_executed_at timestamptz;
begin
  if auth.uid() is null or not private.is_org_admin(p_organization_id) then
    raise exception 'Organization administrator approval required';
  end if;

  select * into v_proposal
  from public.aurelis_action_proposals
  where id = p_proposal_id and organization_id = p_organization_id
  for update;

  if not found then
    raise exception 'Action proposal not found in this organisation';
  end if;

  if v_proposal.execution_status = 'executed' then
    return jsonb_build_object(
      'ok', true,
      'idempotent_replay', true,
      'proposal_id', v_proposal.id,
      'task_id', v_proposal.result_task_id,
      'execution_status', 'executed',
      'note', 'This proposal has already been executed; no second task was created.'
    );
  end if;

  if v_proposal.action_type <> 'task.create' or v_proposal.autonomy_tier <> 'L1' then
    raise exception 'This release only supports L1 internal task creation';
  end if;
  if v_proposal.status <> 'proposed' or v_proposal.policy_decision <> 'permitted'
     or v_proposal.execution_status <> 'not_executed' then
    raise exception 'Proposal is not eligible for execution under its recorded assessment';
  end if;

  select pause_all, blocked_action_types
  into v_pause_all, v_blocked
  from public.aurelis_control_policies
  where organization_id = p_organization_id;

  if not found then
    v_pause_all := true;
    v_blocked := '{}'::text[];
  end if;
  if v_pause_all or v_proposal.action_type = any(coalesce(v_blocked,'{}'::text[])) then
    raise exception 'Current organisation policy blocks this action';
  end if;

  v_task_title := v_proposal.title;
  v_description := coalesce(nullif(v_proposal.action_payload->>'description',''),v_proposal.rationale);
  v_priority := case
    when v_proposal.action_payload->>'priority' in ('low','medium','high','urgent')
      then v_proposal.action_payload->>'priority'
    else 'medium'
  end;

  insert into public.tasks(organization_id,title,description,status,priority)
  values (p_organization_id,v_task_title,v_description,'open',v_priority)
  returning id into v_task_id;

  v_executed_at := now();
  update public.aurelis_action_proposals
  set status='executed',
      execution_status='executed',
      result_task_id=v_task_id,
      executed_by=auth.uid(),
      executed_at=v_executed_at
  where id=v_proposal.id and organization_id=p_organization_id;

  insert into public.aurelis_control_events(
    organization_id,actor_user_id,event_type,entity_type,entity_id,details
  ) values (
    p_organization_id,auth.uid(),'action_executed','task',v_task_id,
    jsonb_build_object('proposal_id',v_proposal.id,'action_type',v_proposal.action_type,'autonomy_tier','L1','approval_mode','explicit_admin_approval')
  );

  return jsonb_build_object(
    'ok',true,
    'idempotent_replay',false,
    'proposal_id',v_proposal.id,
    'task_id',v_task_id,
    'task_title',v_task_title,
    'task_status','open',
    'execution_status','executed',
    'executed_at',v_executed_at
  );
end;
$function$;

revoke all on function private.execute_aurelis_internal_task_for_admin(uuid,uuid) from public, anon;
grant execute on function private.execute_aurelis_internal_task_for_admin(uuid,uuid) to authenticated;

create or replace function public.execute_aurelis_internal_task(
  p_organization_id uuid,
  p_proposal_id uuid
) returns jsonb
language sql
security invoker
set search_path=public,private,pg_temp
as $$ select private.execute_aurelis_internal_task_for_admin(p_organization_id,p_proposal_id); $$;

revoke all on function public.execute_aurelis_internal_task(uuid,uuid) from public, anon;
grant execute on function public.execute_aurelis_internal_task(uuid,uuid) to authenticated;
