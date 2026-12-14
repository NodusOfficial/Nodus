alter table public.organizations add column if not exists access_expires_at timestamptz;
create or replace function private.review_manual_payment_request(p_request_id uuid,p_user_id uuid,p_decision text,p_note text default null)
returns jsonb language plpgsql security definer set search_path=public,private
as $$
declare request_row public.manual_payment_requests%rowtype;new_expiry timestamptz;
begin
 if p_decision not in('approve','reject') then raise exception 'Unsupported payment decision'; end if;
 select * into request_row from public.manual_payment_requests where id=p_request_id for update;
 if not found then raise exception 'Payment request not found'; end if;
 if request_row.status<>'pending' then raise exception 'Payment request has already been reviewed'; end if;
 if p_decision='approve' then
  update public.organizations set plan='manual',access_tier=request_row.requested_plan,access_status='active',
   access_expires_at=(case when access_expires_at>now() then access_expires_at else now() end)+interval '1 month',updated_at=now()
  where id=request_row.organization_id returning access_expires_at into new_expiry;
  update public.organization_settings set scheduled_analysis_enabled=true,analysis_interval_hours=1,updated_at=now() where organization_id=request_row.organization_id;
  insert into public.manual_access_activations(organization_id,activated_by,code_version,activated_at)
  values(request_row.organization_id,p_user_id,'paypal-me-verified',now())
  on conflict(organization_id) do update set activated_by=excluded.activated_by,code_version=excluded.code_version,activated_at=excluded.activated_at;
  update public.manual_payment_requests set status='approved',reviewed_by=p_user_id,reviewed_at=now(),review_note=left(coalesce(p_note,''),1000),updated_at=now() where id=p_request_id;
  insert into public.activity_logs(organization_id,actor_user_id,actor_type,action,entity_type,entity_id,details)
  values(request_row.organization_id,p_user_id,'admin','manual_payment_approved','manual_payment_request',p_request_id,jsonb_build_object('requested_plan',request_row.requested_plan,'amount',request_row.amount,'currency',request_row.currency,'access_expires_at',new_expiry));
 else
  update public.manual_payment_requests set status='rejected',reviewed_by=p_user_id,reviewed_at=now(),review_note=left(coalesce(p_note,''),1000),updated_at=now() where id=p_request_id;
  insert into public.activity_logs(organization_id,actor_user_id,actor_type,action,entity_type,entity_id,details)
  values(request_row.organization_id,p_user_id,'admin','manual_payment_rejected','manual_payment_request',p_request_id,jsonb_build_object('requested_plan',request_row.requested_plan,'reason',left(coalesce(p_note,''),300)));
 end if;
 return jsonb_build_object('request_id',p_request_id,'organization_id',request_row.organization_id,'status',case when p_decision='approve' then 'approved' else 'rejected' end,'access_tier',request_row.requested_plan,'access_expires_at',new_expiry);
end;
$$;
