-- Keep tenant ownership intact when a linked business entity is removed.
alter table public.commitments drop constraint if exists commitments_client_same_org_fkey;
alter table public.commitments add constraint commitments_client_same_org_fkey
  foreign key (organization_id,client_id) references public.clients(organization_id,id) on delete set null (client_id);
alter table public.commitments drop constraint if exists commitments_project_same_org_fkey;
alter table public.commitments add constraint commitments_project_same_org_fkey
  foreign key (organization_id,project_id) references public.projects(organization_id,id) on delete set null (project_id);
alter table public.commitments drop constraint if exists commitments_opportunity_same_org_fkey;
alter table public.commitments add constraint commitments_opportunity_same_org_fkey
  foreign key (organization_id,opportunity_id) references public.opportunities(organization_id,id) on delete set null (opportunity_id);

create or replace function public.complete_commitment(
  p_organization_id uuid,
  p_commitment_id uuid,
  p_outcome text,
  p_result text default '',
  p_revenue_impact text default '',
  p_evidence_note text default '',
  p_value_amount numeric default null,
  p_currency text default 'USD'
) returns jsonb
language plpgsql
security invoker
set search_path = public, private
as $$
declare v_now timestamptz := now(); v_outcome_id uuid;
begin
  if not private.is_org_member(p_organization_id) then raise exception 'Organization access denied'; end if;
  if length(trim(coalesce(p_outcome,''))) < 2 then raise exception 'A concrete outcome is required'; end if;
  if length(trim(coalesce(p_evidence_note,''))) < 2 then raise exception 'Completion evidence is required'; end if;
  update public.commitments set status='completed',outcome=left(trim(p_outcome),180),
    outcome_result=left(coalesce(p_result,''),1000),revenue_impact=left(coalesce(p_revenue_impact,''),500),
    completed_at=v_now,updated_at=v_now
  where id=p_commitment_id and organization_id=p_organization_id and status in ('open','in_progress','blocked');
  if not found then raise exception 'Commitment not found or cannot be completed'; end if;
  insert into public.commitment_outcomes(organization_id,commitment_id,outcome,result,revenue_impact,value_amount,currency,evidence_note,created_by,occurred_at)
  values(p_organization_id,p_commitment_id,left(trim(p_outcome),180),left(coalesce(p_result,''),1000),
    left(coalesce(p_revenue_impact,''),500),p_value_amount,upper(coalesce(p_currency,'USD')),
    left(trim(p_evidence_note),2000),auth.uid(),v_now) returning id into v_outcome_id;
  insert into public.commitment_evidence(organization_id,commitment_id,evidence_type,description,source_label,created_by,observed_at)
  values(p_organization_id,p_commitment_id,'completion',left(trim(p_evidence_note),2000),'Operator completion record',auth.uid(),v_now);
  return jsonb_build_object('commitment_id',p_commitment_id,'outcome_id',v_outcome_id,'status','completed');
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
  if exists(select 1 from public.commitment_evidence where organization_id=p_organization_id and commitment_id=p_commitment_id and evidence_type='contradicting') then
    raise exception 'Contradicting evidence must be resolved before verification';
  end if;
  update public.commitments set status='verified',verified_at=v_now,updated_at=v_now
  where id=p_commitment_id and organization_id=p_organization_id and status='completed';
  if not found then raise exception 'Only a completed commitment can be verified'; end if;
  select id into v_outcome_id from public.commitment_outcomes
    where organization_id=p_organization_id and commitment_id=p_commitment_id
    order by occurred_at desc limit 1;
  if v_outcome_id is null then raise exception 'A recorded outcome is required before verification'; end if;
  update public.commitment_outcomes set verification_status='verified'
    where id=v_outcome_id and organization_id=p_organization_id;
  insert into public.commitment_evidence(organization_id,commitment_id,evidence_type,description,source_label,created_by,observed_at)
  values(p_organization_id,p_commitment_id,'verification',left(trim(p_verification_note),2000),'Operator verification record',auth.uid(),v_now);
  return jsonb_build_object('commitment_id',p_commitment_id,'outcome_id',v_outcome_id,'status','verified');
end;
$$;

revoke all on function public.complete_commitment(uuid,uuid,text,text,text,text,numeric,text) from public, anon;
revoke all on function public.verify_commitment(uuid,uuid,text) from public, anon;
grant execute on function public.complete_commitment(uuid,uuid,text,text,text,text,numeric,text) to authenticated;
grant execute on function public.verify_commitment(uuid,uuid,text) to authenticated;
