alter table public.commitment_evidence
  add column if not exists resolved_at timestamptz,
  add column if not exists resolution_note text not null default '',
  add column if not exists resolved_by uuid references auth.users(id) on delete set null;

create policy "members resolve commitment evidence" on public.commitment_evidence
  for update to authenticated
  using (private.is_org_member(organization_id))
  with check (private.is_org_member(organization_id) and resolved_by=(select auth.uid()));

create or replace function public.resolve_commitment_contradiction(
  p_organization_id uuid,
  p_evidence_id uuid,
  p_resolution_note text
) returns jsonb
language plpgsql
security invoker
set search_path = public, private
as $$
declare v_now timestamptz := now();
begin
  if not private.is_org_member(p_organization_id) then raise exception 'Organization access denied'; end if;
  if length(trim(coalesce(p_resolution_note,''))) < 3 then raise exception 'A resolution note is required'; end if;
  update public.commitment_evidence
    set resolved_at=v_now,resolution_note=left(trim(p_resolution_note),1000),resolved_by=auth.uid()
  where id=p_evidence_id and organization_id=p_organization_id
    and evidence_type='contradicting' and resolved_at is null;
  if not found then raise exception 'Unresolved contradictory evidence was not found'; end if;
  return jsonb_build_object('evidence_id',p_evidence_id,'resolved_at',v_now);
end;
$$;

create or replace function public.verify_commitment(
  p_organization_id uuid,
  p_commitment_id uuid,
  p_verification_note text
) returns jsonb
language plpgsql
security invoker
set search_path = public, private
as $$
declare v_now timestamptz := now(); v_outcome_id uuid;
begin
  if not private.is_org_member(p_organization_id) then raise exception 'Organization access denied'; end if;
  if length(trim(coalesce(p_verification_note,''))) < 2 then raise exception 'Verification evidence is required'; end if;
  if exists(select 1 from public.commitment_evidence
    where organization_id=p_organization_id and commitment_id=p_commitment_id
      and evidence_type='contradicting' and resolved_at is null) then
    raise exception 'Contradicting evidence must be resolved before verification';
  end if;
  select id into v_outcome_id from public.commitment_outcomes
    where organization_id=p_organization_id and commitment_id=p_commitment_id
    order by occurred_at desc limit 1;
  if v_outcome_id is null then raise exception 'A recorded outcome is required before verification'; end if;
  update public.commitments set status='verified',verified_at=v_now,updated_at=v_now
  where id=p_commitment_id and organization_id=p_organization_id and status='completed';
  if not found then raise exception 'Only a completed commitment can be verified'; end if;
  update public.commitment_outcomes set verification_status='verified'
    where id=v_outcome_id and organization_id=p_organization_id;
  insert into public.commitment_evidence(organization_id,commitment_id,evidence_type,description,source_label,created_by,observed_at)
  values(p_organization_id,p_commitment_id,'verification',left(trim(p_verification_note),2000),'Operator verification record',auth.uid(),v_now);
  return jsonb_build_object('commitment_id',p_commitment_id,'outcome_id',v_outcome_id,'status','verified');
end;
$$;

revoke all on function public.resolve_commitment_contradiction(uuid,uuid,text) from public, anon;
grant execute on function public.resolve_commitment_contradiction(uuid,uuid,text) to authenticated;
