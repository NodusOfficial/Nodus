-- Run against a migrated Supabase database with at least one public.users row.
-- All test organisations and records are rolled back.
begin;
do $$
declare uid uuid; org_a uuid:=gen_random_uuid(); org_b uuid:=gen_random_uuid();
begin
 select id into uid from public.users order by created_at limit 1;
 if uid is null then raise exception 'A test user is required'; end if;
 perform set_config('request.jwt.claim.sub',uid::text,true);
 perform set_config('request.jwt.claim.role','authenticated',true);
 insert into public.organizations(id,name,slug,industry) values
  (org_a,'Vishn Monitor Test A','vishn-monitor-a-'||substr(org_a::text,1,8),'service_business'),
  (org_b,'Vishn Monitor Test B','vishn-monitor-b-'||substr(org_b::text,1,8),'service_business');
 insert into public.organization_members(organization_id,user_id,role) values(org_a,uid,'owner');
end $$;
set local role authenticated;

-- Exercise the same authenticated RPCs used by the browser workbench.
select public.replace_operational_source_records(
 (select id from public.organizations where name='Vishn Monitor Test A' order by created_at desc limit 1),
 'invoice',
 jsonb_build_array(jsonb_build_object(
  'id','smoke-invoice-1','number','SMOKE-001','customer_id','smoke-customer',
  'amount',100,'currency','USD','issued_at',now()-interval '45 days',
  'due_at',now()-interval '20 days','status','sent'
 ))
);
select public.replace_operational_source_records(
 (select id from public.organizations where name='Vishn Monitor Test A' order by created_at desc limit 1),
 'payment',
 jsonb_build_array(jsonb_build_object(
  'id','smoke-payment-1','invoice_id','missing-invoice','amount',25,
  'currency','USD','received_at',now()-interval '1 day'
 ))
);
select public.run_operational_monitor_now(
 (select id from public.organizations where name='Vishn Monitor Test A' order by created_at desc limit 1)
);

do $$
declare org_a uuid; org_b uuid; findings_count integer; plans_count integer; denied boolean:=false;
begin
 select id into org_a from public.organizations where name='Vishn Monitor Test A' order by created_at desc limit 1;
 select id into org_b from public.organizations where name='Vishn Monitor Test B' order by created_at desc limit 1;
 select count(*) into findings_count from public.operational_findings where organization_id=org_a and detection_state='active';
 select count(*) into plans_count from public.operational_findings where organization_id=org_a and assigned_worker is not null and jsonb_array_length(work_steps)>0 and jsonb_array_length(acceptance_criteria)>0;
 if findings_count<2 or plans_count<>findings_count then
  raise exception 'Expected at least two findings with complete plans; got findings %, plans %',findings_count,plans_count;
 end if;
 begin
  perform public.run_operational_monitor_now(org_b);
 exception when others then
  denied:=position('Workspace membership required' in sqlerrm)>0;
 end;
 if not denied then raise exception 'Cross-tenant scan was not denied'; end if;
 if exists(select 1 from public.operational_findings where organization_id=org_b) then
  raise exception 'Cross-tenant findings were visible';
 end if;
end $$;
rollback;
