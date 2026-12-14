alter table public.organizations add column if not exists access_tier text not null default 'free' check(access_tier in('free','starter','growth'));
create table if not exists public.manual_payment_requests(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 requested_by uuid not null references auth.users(id) on delete restrict,
 requested_plan text not null check(requested_plan in('starter','growth')),
 amount numeric(10,2) not null check(amount in(99,299)),
 currency text not null default 'USD' check(currency='USD'),
 payer_email text not null,
 transaction_reference text not null,
 customer_note text,
 status text not null default 'pending' check(status in('pending','approved','rejected')),
 reviewed_by uuid references auth.users(id) on delete set null,
 reviewed_at timestamptz,
 review_note text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint manual_payment_amount_matches_plan check((requested_plan='starter' and amount=99) or (requested_plan='growth' and amount=299))
);
create index if not exists manual_payment_requests_org_created_idx on public.manual_payment_requests(organization_id,created_at desc);
create index if not exists manual_payment_requests_status_created_idx on public.manual_payment_requests(status,created_at desc);
alter table public.manual_payment_requests enable row level security;
drop policy if exists manual_payment_requests_member_read on public.manual_payment_requests;
create policy manual_payment_requests_member_read on public.manual_payment_requests for select to authenticated using(exists(select 1 from public.organization_members m where m.organization_id=manual_payment_requests.organization_id and m.user_id=auth.uid()));
revoke all on public.manual_payment_requests from anon,authenticated;
grant select on public.manual_payment_requests to authenticated;
grant all on public.manual_payment_requests to service_role;
create or replace function private.review_manual_payment_request(p_request_id uuid,p_user_id uuid,p_decision text,p_note text default null)
returns jsonb language plpgsql security definer set search_path=public,private
as $$
declare request_row public.manual_payment_requests%rowtype;
begin
 if p_decision not in('approve','reject') then raise exception 'Unsupported payment decision'; end if;
 select * into request_row from public.manual_payment_requests where id=p_request_id for update;
 if not found then raise exception 'Payment request not found'; end if;
 if request_row.status<>'pending' then raise exception 'Payment request has already been reviewed'; end if;
 if p_decision='approve' then
  update public.organizations set plan='manual',access_tier=request_row.requested_plan,access_status='active',updated_at=now() where id=request_row.organization_id;
  update public.organization_settings set scheduled_analysis_enabled=true,updated_at=now() where organization_id=request_row.organization_id;
  update public.manual_payment_requests set status='approved',reviewed_by=p_user_id,reviewed_at=now(),review_note=left(coalesce(p_note,''),1000),updated_at=now() where id=p_request_id;
  insert into public.activity_logs(organization_id,actor_user_id,actor_type,action,entity_type,entity_id,details)
  values(request_row.organization_id,p_user_id,'admin','manual_payment_approved','manual_payment_request',p_request_id,jsonb_build_object('requested_plan',request_row.requested_plan,'amount',request_row.amount,'currency',request_row.currency));
 else
  update public.manual_payment_requests set status='rejected',reviewed_by=p_user_id,reviewed_at=now(),review_note=left(coalesce(p_note,''),1000),updated_at=now() where id=p_request_id;
  insert into public.activity_logs(organization_id,actor_user_id,actor_type,action,entity_type,entity_id,details)
  values(request_row.organization_id,p_user_id,'admin','manual_payment_rejected','manual_payment_request',p_request_id,jsonb_build_object('requested_plan',request_row.requested_plan,'reason',left(coalesce(p_note,''),300)));
 end if;
 return jsonb_build_object('request_id',p_request_id,'organization_id',request_row.organization_id,'status',case when p_decision='approve' then 'approved' else 'rejected' end,'access_tier',request_row.requested_plan);
end;
$$;
revoke all on function private.review_manual_payment_request(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function private.review_manual_payment_request(uuid,uuid,text,text) to service_role;
create or replace function public.review_manual_payment_request(p_request_id uuid,p_user_id uuid,p_decision text,p_note text default null)
returns jsonb language sql security invoker set search_path=public,private
as $$ select private.review_manual_payment_request(p_request_id,p_user_id,p_decision,p_note); $$;
revoke all on function public.review_manual_payment_request(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.review_manual_payment_request(uuid,uuid,text,text) to service_role;
