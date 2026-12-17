-- Serialize policy assessment per organization so concurrent L2 requests cannot exceed the daily budget.
create or replace function private.assess_aurelis_action_for_member(
  p_organization_id uuid,
  p_action_type text,
  p_title text,
  p_rationale text,
  p_action_payload jsonb,
  p_evidence_refs jsonb,
  p_idempotency_key text
) returns jsonb
language plpgsql
security definer
set search_path to public, private, pg_temp
as $function$
declare
  v_pause_all boolean := true;
  v_allowed text[] := '{}'::text[];
  v_blocked text[] := '{}'::text[];
  v_max_l2 integer := 0;
  v_daily_l2 integer := 0;
  v_tier text;
  v_decision text;
  v_status text;
  v_reason text;
  v_payload jsonb := coalesce(p_action_payload, '{}'::jsonb);
  v_refs jsonb := coalesce(p_evidence_refs, '[]'::jsonb);
  v_hash text;
  v_id uuid;
  v_existing public.aurelis_action_proposals%rowtype;
  v_inserted boolean := false;
begin
  if auth.uid() is null or not private.is_org_editor(p_organization_id) then
    raise exception 'Organization editor access required';
  end if;
  if p_action_type is null or length(trim(p_action_type)) = 0 or length(p_action_type) > 100
     or p_title is null or length(trim(p_title)) = 0 or length(p_title) > 180
     or length(coalesce(p_rationale,'')) > 1000
     or p_idempotency_key is null or p_idempotency_key !~ '^[A-Za-z0-9:_-]{8,120}$' then
    raise exception 'Invalid action assessment input';
  end if;
  if jsonb_typeof(v_payload) <> 'object' or octet_length(v_payload::text) > 3000 then
    raise exception 'Action payload must be a bounded JSON object';
  end if;
  if jsonb_typeof(v_refs) <> 'array' then
    raise exception 'Evidence references must be an array';
  end if;
  if jsonb_array_length(v_refs) > 20 then
    raise exception 'Evidence references are limited to 20 items';
  end if;
  if exists (
    select 1 from jsonb_array_elements(v_refs) as ref(value)
    where jsonb_typeof(ref.value) <> 'string' or length(trim(ref.value #>> '{}')) = 0 or length(ref.value #>> '{}') > 160
  ) then
    raise exception 'Evidence references must be non-empty strings of at most 160 characters';
  end if;

  v_hash := md5(jsonb_build_object(
    'action_type', p_action_type, 'title', p_title, 'rationale', coalesce(p_rationale,''),
    'payload', v_payload, 'evidence_refs', v_refs
  )::text);

  insert into public.aurelis_control_policies (organization_id)
  values (p_organization_id)
  on conflict (organization_id) do nothing;

  select pause_all, allowed_l2_actions, blocked_action_types, max_l2_per_day
  into v_pause_all, v_allowed, v_blocked, v_max_l2
  from public.aurelis_control_policies
  where organization_id = p_organization_id
  for update;

  v_tier := case
    when p_action_type = any(array[
      'internal_task','task.create','task.update_status','lead.stage_update',
      'memory_record','report_generate','merchant_review','data_review','margin_review'
    ]) then 'L1'
    when p_action_type = any(array[
      'task.create_auto','followup.schedule','dataset.import','lead.followup_draft'
    ]) then 'L2'
    else 'L3'
  end;

  if p_action_type = any(v_blocked) then
    v_decision := 'blocked'; v_reason := 'This action type is explicitly blocked by workspace policy.';
  elsif v_pause_all then
    v_decision := 'blocked'; v_reason := 'The workspace autonomy kill switch is active.';
  elsif v_tier = 'L1' then
    v_decision := 'permitted'; v_reason := 'The policy permits this bounded internal action; execution is not part of this release.';
  elsif v_tier = 'L2' then
    select count(*) into v_daily_l2
    from public.aurelis_action_proposals
    where organization_id = p_organization_id
      and autonomy_tier = 'L2'
      and policy_decision = 'permitted'
      and created_at >= date_trunc('day', now());

    if not (p_action_type = any(v_allowed)) then
      v_decision := 'approval_required'; v_reason := 'This L2 action is not on the workspace allowlist.';
    elsif v_max_l2 = 0 then
      v_decision := 'approval_required'; v_reason := 'No daily L2 automatic-eligibility budget has been configured.';
    elsif v_daily_l2 >= v_max_l2 then
      v_decision := 'approval_required'; v_reason := 'The daily L2 automatic-eligibility budget has been reached.';
    else
      v_decision := 'permitted'; v_reason := 'The policy permits this allowlisted L2 proposal within the configured daily assessment budget.';
    end if;
  else
    v_decision := 'approval_required'; v_reason := 'L3 or unclassified actions require explicit human approval; no approval-to-execution path is enabled.';
  end if;

  v_status := case
    when v_decision = 'blocked' then 'blocked'
    when v_decision = 'approval_required' then 'waiting_approval'
    else 'proposed'
  end;

  insert into public.aurelis_action_proposals (
    organization_id, action_type, autonomy_tier, title, rationale,
    action_payload, evidence_refs, request_hash, policy_decision,
    policy_reason, status, idempotency_key, created_by
  ) values (
    p_organization_id, p_action_type, v_tier, trim(p_title), coalesce(p_rationale,''),
    v_payload, v_refs, v_hash, v_decision, v_reason, v_status,
    p_idempotency_key, auth.uid()
  )
  on conflict (organization_id, idempotency_key) do nothing
  returning id into v_id;

  if v_id is null then
    select * into v_existing
    from public.aurelis_action_proposals
    where organization_id = p_organization_id and idempotency_key = p_idempotency_key
    for update;
    if v_existing.request_hash <> v_hash then
      raise exception 'Idempotency key was already used for a different request';
    end if;
    return jsonb_build_object(
      'proposal', to_jsonb(v_existing) - 'action_payload' - 'request_hash',
      'assessment', jsonb_build_object('tier',v_existing.autonomy_tier,'decision',v_existing.policy_decision,'reason',v_existing.policy_reason),
      'idempotent_replay', true,
      'execution_status', 'not_executed',
      'evidence_status', 'references_not_verified'
    );
  end if;

  insert into public.aurelis_control_events (
    organization_id, actor_user_id, event_type, entity_type, entity_id, details
  ) values (
    p_organization_id, auth.uid(), 'action_assessed', 'action_proposal', v_id,
    jsonb_build_object('action_type',p_action_type,'tier',v_tier,'decision',v_decision,'status',v_status,'evidence_reference_count',jsonb_array_length(v_refs))
  );

  select * into v_existing from public.aurelis_action_proposals where id = v_id;
  return jsonb_build_object(
    'proposal', to_jsonb(v_existing) - 'action_payload' - 'request_hash',
    'assessment', jsonb_build_object('tier',v_tier,'decision',v_decision,'reason',v_reason),
    'idempotent_replay', false,
    'execution_status', 'not_executed',
    'evidence_status', 'references_not_verified'
  );
end;
$function$;
