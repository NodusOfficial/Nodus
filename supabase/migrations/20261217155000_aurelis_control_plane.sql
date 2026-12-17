-- NODUS × Aurelis: tenant-scoped governance, action assessment and assurance records.
-- The control plane assesses and records proposed actions. It does not execute them.

create table if not exists public.aurelis_control_policies (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  pause_all boolean not null default true,
  allowed_l2_actions text[] not null default '{}'::text[],
  blocked_action_types text[] not null default '{}'::text[],
  max_l2_per_day integer not null default 0 check (max_l2_per_day between 0 and 100),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.aurelis_action_proposals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  action_type text not null,
  autonomy_tier text not null check (autonomy_tier in ('L1','L2','L3')),
  title text not null,
  rationale text not null default '',
  action_payload jsonb not null default '{}'::jsonb check (jsonb_typeof(action_payload) = 'object'),
  evidence_refs jsonb not null default '[]'::jsonb check (jsonb_typeof(evidence_refs) = 'array'),
  request_hash text not null,
  policy_decision text not null check (policy_decision in ('permitted','approval_required','blocked')),
  policy_reason text not null,
  status text not null check (status in ('proposed','waiting_approval','blocked')),
  execution_status text not null default 'not_executed' check (execution_status = 'not_executed'),
  evidence_status text not null default 'references_not_verified' check (evidence_status = 'references_not_verified'),
  idempotency_key text not null,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (organization_id, idempotency_key)
);

create index if not exists aurelis_action_proposals_org_created_idx
  on public.aurelis_action_proposals(organization_id, created_at desc);
create index if not exists aurelis_action_proposals_org_status_idx
  on public.aurelis_action_proposals(organization_id, status, created_at desc);

create table if not exists public.aurelis_control_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists aurelis_control_events_org_created_idx
  on public.aurelis_control_events(organization_id, created_at desc);

alter table public.aurelis_control_policies enable row level security;
alter table public.aurelis_action_proposals enable row level security;
alter table public.aurelis_control_events enable row level security;

drop policy if exists "members read Aurelis control policies" on public.aurelis_control_policies;
create policy "members read Aurelis control policies"
  on public.aurelis_control_policies for select to authenticated
  using (private.is_org_member(organization_id));

drop policy if exists "members read Aurelis action proposals" on public.aurelis_action_proposals;
create policy "members read Aurelis action proposals"
  on public.aurelis_action_proposals for select to authenticated
  using (private.is_org_member(organization_id));

drop policy if exists "members read Aurelis control events" on public.aurelis_control_events;
create policy "members read Aurelis control events"
  on public.aurelis_control_events for select to authenticated
  using (private.is_org_member(organization_id));

revoke all on public.aurelis_control_policies from anon, public;
revoke all on public.aurelis_action_proposals from anon, public;
revoke all on public.aurelis_control_events from anon, public;
grant select on public.aurelis_control_policies to authenticated;
grant select on public.aurelis_action_proposals to authenticated;
grant select on public.aurelis_control_events to authenticated;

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
    'evidence_refs', evidence_refs, 'created_at', created_at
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
    'execution_status', 'not_executed',
    'evidence_boundary', 'Evidence references are retained but not independently authenticated by this control plane.'
  );
end;
$function$;

create or replace function private.update_aurelis_control_policy_for_admin(
  p_organization_id uuid,
  p_pause_all boolean,
  p_allowed_l2_actions text[],
  p_blocked_action_types text[],
  p_max_l2_per_day integer
) returns jsonb
language plpgsql
security definer
set search_path to public, private, pg_temp
as $function$
declare
  v_allowed text[] := coalesce(p_allowed_l2_actions, '{}'::text[]);
  v_blocked text[] := coalesce(p_blocked_action_types, '{}'::text[]);
  v_now timestamptz := now();
  v_policy jsonb;
begin
  if auth.uid() is null or not private.is_org_admin(p_organization_id) then
    raise exception 'Organization administrator access required';
  end if;
  if p_pause_all is null or p_max_l2_per_day is null or p_max_l2_per_day < 0 or p_max_l2_per_day > 100 then
    raise exception 'Invalid control policy values';
  end if;
  if cardinality(v_allowed) > 4
     or exists (select 1 from unnest(v_allowed) as a(value) where a.value not in ('task.create_auto','followup.schedule','dataset.import','lead.followup_draft'))
     or cardinality(v_allowed) <> (select count(distinct a.value) from unnest(v_allowed) as a(value)) then
    raise exception 'Unknown or duplicate L2 action type';
  end if;
  if cardinality(v_blocked) > 100
     or exists (select 1 from unnest(v_blocked) as b(value) where b.value is null or length(trim(b.value)) = 0 or length(b.value) > 100) then
    raise exception 'Invalid blocked action list';
  end if;

  insert into public.aurelis_control_policies (
    organization_id, pause_all, allowed_l2_actions, blocked_action_types,
    max_l2_per_day, updated_by, updated_at
  ) values (
    p_organization_id, p_pause_all, v_allowed, v_blocked,
    p_max_l2_per_day, auth.uid(), v_now
  )
  on conflict (organization_id) do update set
    pause_all = excluded.pause_all,
    allowed_l2_actions = excluded.allowed_l2_actions,
    blocked_action_types = excluded.blocked_action_types,
    max_l2_per_day = excluded.max_l2_per_day,
    updated_by = excluded.updated_by,
    updated_at = excluded.updated_at;

  insert into public.aurelis_control_events (
    organization_id, actor_user_id, event_type, entity_type, entity_id, details
  ) values (
    p_organization_id, auth.uid(), 'policy_updated', 'control_policy', p_organization_id,
    jsonb_build_object(
      'pause_all', p_pause_all,
      'allowed_l2_actions', to_jsonb(v_allowed),
      'blocked_action_types', to_jsonb(v_blocked),
      'max_l2_per_day', p_max_l2_per_day
    )
  );

  v_policy := jsonb_build_object(
    'pause_all', p_pause_all,
    'allowed_l2_actions', to_jsonb(v_allowed),
    'blocked_action_types', to_jsonb(v_blocked),
    'max_l2_per_day', p_max_l2_per_day,
    'updated_at', v_now
  );
  return v_policy;
end;
$function$;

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
  where organization_id = p_organization_id;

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

revoke all on function private.get_aurelis_control_snapshot_for_member(uuid) from public, anon;
revoke all on function private.update_aurelis_control_policy_for_admin(uuid,boolean,text[],text[],integer) from public, anon;
revoke all on function private.assess_aurelis_action_for_member(uuid,text,text,text,jsonb,jsonb,text) from public, anon;
grant execute on function private.get_aurelis_control_snapshot_for_member(uuid) to authenticated;
grant execute on function private.update_aurelis_control_policy_for_admin(uuid,boolean,text[],text[],integer) to authenticated;
grant execute on function private.assess_aurelis_action_for_member(uuid,text,text,text,jsonb,jsonb,text) to authenticated;

create or replace function public.get_aurelis_control_snapshot(p_organization_id uuid)
returns jsonb language sql security invoker set search_path=public,private,pg_temp
as $$ select private.get_aurelis_control_snapshot_for_member(p_organization_id); $$;

create or replace function public.update_aurelis_control_policy(
  p_organization_id uuid,p_pause_all boolean,p_allowed_l2_actions text[],
  p_blocked_action_types text[],p_max_l2_per_day integer
) returns jsonb language sql security invoker set search_path=public,private,pg_temp
as $$ select private.update_aurelis_control_policy_for_admin(p_organization_id,p_pause_all,p_allowed_l2_actions,p_blocked_action_types,p_max_l2_per_day); $$;

create or replace function public.assess_aurelis_action(
  p_organization_id uuid,p_action_type text,p_title text,p_rationale text,
  p_action_payload jsonb,p_evidence_refs jsonb,p_idempotency_key text
) returns jsonb language sql security invoker set search_path=public,private,pg_temp
as $$ select private.assess_aurelis_action_for_member(p_organization_id,p_action_type,p_title,p_rationale,p_action_payload,p_evidence_refs,p_idempotency_key); $$;

revoke all on function public.get_aurelis_control_snapshot(uuid) from public, anon;
revoke all on function public.update_aurelis_control_policy(uuid,boolean,text[],text[],integer) from public, anon;
revoke all on function public.assess_aurelis_action(uuid,text,text,text,jsonb,jsonb,text) from public, anon;
grant execute on function public.get_aurelis_control_snapshot(uuid) to authenticated;
grant execute on function public.update_aurelis_control_policy(uuid,boolean,text[],text[],integer) to authenticated;
grant execute on function public.assess_aurelis_action(uuid,text,text,text,jsonb,jsonb,text) to authenticated;
 then
    raise exception 'Invalid action assessment input';
  end if;
  if jsonb_typeof(v_payload) <> 'object' or octet_length(v_payload::text) > 3000 then
    raise exception 'Action payload must be a bounded JSON object';
  end if;
  if jsonb_typeof(v_refs) <> 'array' or jsonb_array_length(v_refs) > 20 then
    raise exception 'Evidence references must be an array of up to 20 items';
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
  where organization_id = p_organization_id;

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

revoke all on function private.get_aurelis_control_snapshot_for_member(uuid) from public, anon;
revoke all on function private.update_aurelis_control_policy_for_admin(uuid,boolean,text[],text[],integer) from public, anon;
revoke all on function private.assess_aurelis_action_for_member(uuid,text,text,text,jsonb,jsonb,text) from public, anon;
grant execute on function private.get_aurelis_control_snapshot_for_member(uuid) to authenticated;
grant execute on function private.update_aurelis_control_policy_for_admin(uuid,boolean,text[],text[],integer) to authenticated;
grant execute on function private.assess_aurelis_action_for_member(uuid,text,text,text,jsonb,jsonb,text) to authenticated;

create or replace function public.get_aurelis_control_snapshot(p_organization_id uuid)
returns jsonb language sql security invoker set search_path=public,private,pg_temp
as $$ select private.get_aurelis_control_snapshot_for_member(p_organization_id); $$;

create or replace function public.update_aurelis_control_policy(
  p_organization_id uuid,p_pause_all boolean,p_allowed_l2_actions text[],
  p_blocked_action_types text[],p_max_l2_per_day integer
) returns jsonb language sql security invoker set search_path=public,private,pg_temp
as $$ select private.update_aurelis_control_policy_for_admin(p_organization_id,p_pause_all,p_allowed_l2_actions,p_blocked_action_types,p_max_l2_per_day); $$;

create or replace function public.assess_aurelis_action(
  p_organization_id uuid,p_action_type text,p_title text,p_rationale text,
  p_action_payload jsonb,p_evidence_refs jsonb,p_idempotency_key text
) returns jsonb language sql security invoker set search_path=public,private,pg_temp
as $$ select private.assess_aurelis_action_for_member(p_organization_id,p_action_type,p_title,p_rationale,p_action_payload,p_evidence_refs,p_idempotency_key); $$;

revoke all on function public.get_aurelis_control_snapshot(uuid) from public, anon;
revoke all on function public.update_aurelis_control_policy(uuid,boolean,text[],text[],integer) from public, anon;
revoke all on function public.assess_aurelis_action(uuid,text,text,text,jsonb,jsonb,text) from public, anon;
grant execute on function public.get_aurelis_control_snapshot(uuid) to authenticated;
grant execute on function public.update_aurelis_control_policy(uuid,boolean,text[],text[],integer) to authenticated;
grant execute on function public.assess_aurelis_action(uuid,text,text,text,jsonb,jsonb,text) to authenticated;
