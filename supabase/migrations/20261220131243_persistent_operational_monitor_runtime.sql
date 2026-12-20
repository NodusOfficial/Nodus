create table if not exists public.operational_source_records (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  record_type text not null check (record_type in ('invoice','payment','contract','commitment')),
  external_id text not null check (length(external_id) between 1 and 160),
  source_payload jsonb not null check (jsonb_typeof(source_payload) = 'object'),
  source_updated_at timestamptz,
  imported_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id, record_type, external_id)
);
create index if not exists operational_source_records_org_type_idx on public.operational_source_records (organization_id, record_type);
create table if not exists public.operational_monitor_runs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  status text not null default 'running' check (status in ('running','completed','failed')),
  engine_version text not null default 'sql-monitor-1.0.0',
  source_counts jsonb not null default '{}'::jsonb,
  finding_counts jsonb not null default '{}'::jsonb,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  error text
);
create index if not exists operational_monitor_runs_org_time_idx on public.operational_monitor_runs (organization_id, started_at desc);
create table if not exists public.operational_findings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  finding_key text not null,
  category text not null,
  severity text not null check (severity in ('critical','high','medium','low')),
  priority_score integer not null check (priority_score between 0 and 100),
  title text not null,
  summary text not null,
  evidence jsonb not null default '[]'::jsonb,
  calculation jsonb not null default '{}'::jsonb,
  recommended_resolution text not null,
  detection_state text not null default 'active' check (detection_state in ('active','no_longer_detected')),
  workflow_status text not null default 'awaiting_review' check (workflow_status in ('awaiting_review','approved','dismissed','resolved')),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  occurrence_count integer not null default 1,
  last_run_id uuid references public.operational_monitor_runs(id) on delete set null,
  resolution_verified boolean not null default false,
  resolution_evidence jsonb not null default '[]'::jsonb,
  resolved_at timestamptz,
  unique (organization_id, finding_key),
  check (workflow_status <> 'resolved' or resolution_verified = true)
);
create index if not exists operational_findings_org_active_idx on public.operational_findings (organization_id, detection_state, severity, last_seen_at desc);
alter table public.operational_source_records enable row level security;
alter table public.operational_monitor_runs enable row level security;
alter table public.operational_findings enable row level security;
create policy "members read operational source records" on public.operational_source_records for select to authenticated using (private.is_org_member(organization_id));
create policy "editors insert operational source records" on public.operational_source_records for insert to authenticated with check (private.is_org_editor(organization_id) and imported_by = (select auth.uid()));
create policy "editors update operational source records" on public.operational_source_records for update to authenticated using (private.is_org_editor(organization_id)) with check (private.is_org_editor(organization_id) and imported_by = (select auth.uid()));
create policy "members read operational monitor runs" on public.operational_monitor_runs for select to authenticated using (private.is_org_member(organization_id));
create policy "members read operational findings" on public.operational_findings for select to authenticated using (private.is_org_member(organization_id));
create policy "editors update operational findings" on public.operational_findings for update to authenticated using (private.is_org_editor(organization_id)) with check (private.is_org_editor(organization_id));
grant select, insert, update on public.operational_source_records to authenticated;
grant select on public.operational_monitor_runs, public.operational_findings to authenticated;
grant update (workflow_status) on public.operational_findings to authenticated;

create or replace function private.try_operational_timestamp(p_value text)
returns timestamptz language plpgsql immutable set search_path = ''
as $$ begin if p_value is null or btrim(p_value) = '' then return null; end if; return p_value::timestamptz; exception when others then return null; end; $$;
create or replace function private.try_operational_numeric(p_value text)
returns numeric language plpgsql immutable set search_path = ''
as $$ begin if p_value is null or btrim(p_value) = '' then return null; end if; return p_value::numeric; exception when others then return null; end; $$;

create or replace function private.record_operational_finding(
 p_org uuid,p_run uuid,p_key text,p_category text,p_severity text,p_priority integer,p_title text,p_summary text,p_evidence jsonb,p_calculation jsonb,p_resolution text
) returns void language plpgsql security definer set search_path = ''
as $$
begin
 insert into public.operational_findings(organization_id,finding_key,category,severity,priority_score,title,summary,evidence,calculation,recommended_resolution,detection_state,last_seen_at,occurrence_count,last_run_id)
 values(p_org,p_key,p_category,p_severity,p_priority,p_title,p_summary,coalesce(p_evidence,'[]'::jsonb),coalesce(p_calculation,'{}'::jsonb),p_resolution,'active',now(),1,p_run)
 on conflict(organization_id,finding_key) do update set
 category=excluded.category,severity=excluded.severity,priority_score=excluded.priority_score,title=excluded.title,summary=excluded.summary,evidence=excluded.evidence,calculation=excluded.calculation,recommended_resolution=excluded.recommended_resolution,detection_state='active',last_seen_at=now(),occurrence_count=public.operational_findings.occurrence_count+1,last_run_id=excluded.last_run_id,
 workflow_status=case when public.operational_findings.workflow_status='resolved' and public.operational_findings.resolution_verified then 'awaiting_review' else public.operational_findings.workflow_status end,
 resolution_verified=case when public.operational_findings.workflow_status='resolved' then false else public.operational_findings.resolution_verified end,
 resolved_at=case when public.operational_findings.workflow_status='resolved' then null else public.operational_findings.resolved_at end;
end; $$;

create or replace function private.run_operational_monitor_cycle()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare org record; run_id uuid; inv record; pay record; con record; com record; paid numeric; outstanding numeric; days_overdue integer; days_to_renewal integer; n integer; total integer:=0; active_count integer; src_counts jsonb; f_counts jsonb; result jsonb:='[]'::jsonb; evidence jsonb;
begin
 for org in select distinct organization_id from public.operational_source_records loop
  insert into public.operational_monitor_runs(organization_id) values(org.organization_id) returning id into run_id;
  select jsonb_build_object('invoices',count(*) filter(where record_type='invoice'),'payments',count(*) filter(where record_type='payment'),'contracts',count(*) filter(where record_type='contract'),'commitments',count(*) filter(where record_type='commitment')) into src_counts from public.operational_source_records where organization_id=org.organization_id;
  update public.operational_findings set detection_state='no_longer_detected' where organization_id=org.organization_id and detection_state='active';
  for pay in select external_id,source_payload from public.operational_source_records where organization_id=org.organization_id and record_type='payment' loop
   if not exists(select 1 from public.operational_source_records i where i.organization_id=org.organization_id and i.record_type='invoice' and i.external_id=coalesce(pay.source_payload->>'invoice_id','') and upper(i.source_payload->>'currency')=upper(pay.source_payload->>'currency')) then
    evidence:=jsonb_build_array(jsonb_build_object('record_type','payment','record_id',pay.external_id));
    if coalesce(pay.source_payload->>'invoice_id','')<>'' then evidence:=evidence||jsonb_build_array(jsonb_build_object('record_type','invoice_reference','record_id',pay.source_payload->>'invoice_id')); end if;
    perform private.record_operational_finding(org.organization_id,run_id,'unallocated-payment:'||pay.external_id,'unallocated_cash','high',72,'Payment is not matched to a valid invoice','A payment record cannot be reconciled to a supplied invoice in the same currency.',evidence,jsonb_build_object('payment_amount',private.try_operational_numeric(pay.source_payload->>'amount'),'payment_currency',pay.source_payload->>'currency','referenced_invoice_found',false),'Match the receipt against bank remittance and the accounts-receivable ledger; do not allocate without evidence.');
   end if;
  end loop;
  for inv in select external_id,source_payload from public.operational_source_records where organization_id=org.organization_id and record_type='invoice' loop
   if private.try_operational_numeric(inv.source_payload->>'amount') is null or private.try_operational_timestamp(inv.source_payload->>'due_at') is null then continue; end if;
   select coalesce(sum(private.try_operational_numeric(p.source_payload->>'amount')),0) into paid from public.operational_source_records p where p.organization_id=org.organization_id and p.record_type='payment' and p.source_payload->>'invoice_id'=inv.external_id and upper(p.source_payload->>'currency')=upper(inv.source_payload->>'currency');
   outstanding:=greatest(0,private.try_operational_numeric(inv.source_payload->>'amount')-paid);
   days_overdue:=floor(extract(epoch from(now()-private.try_operational_timestamp(inv.source_payload->>'due_at')))/86400)::integer;
   if outstanding>0 and days_overdue>0 and lower(coalesce(inv.source_payload->>'status','')) not in('void','cancelled','paid') then
    perform private.record_operational_finding(org.organization_id,run_id,'overdue-invoice:'||inv.external_id,'overdue_receivable',case when days_overdue>=25 then 'critical' when days_overdue>=10 then 'high' else 'medium' end,least(99,60+least(30,days_overdue)),'Overdue receivable','Invoice '||coalesce(inv.source_payload->>'number',inv.external_id)||' has an outstanding recorded balance and is '||days_overdue||' day(s) past due.',jsonb_build_array(jsonb_build_object('record_type','invoice','record_id',inv.external_id)),jsonb_build_object('invoice_amount',private.try_operational_numeric(inv.source_payload->>'amount'),'matched_payments',paid,'outstanding_balance',outstanding,'overdue_days',days_overdue),'Verify the balance, credits, disputes and receipt status; then assign an owner and approved collection next step.');
   end if;
   if coalesce(inv.source_payload->>'number','')<>'' then
    select count(*) into n from public.operational_source_records d where d.organization_id=org.organization_id and d.record_type='invoice' and d.external_id<>inv.external_id and d.source_payload->>'number'=inv.source_payload->>'number' and coalesce(d.source_payload->>'customer_id','')=coalesce(inv.source_payload->>'customer_id','') and upper(d.source_payload->>'currency')=upper(inv.source_payload->>'currency');
    if n>0 then perform private.record_operational_finding(org.organization_id,run_id,'duplicate-invoice:'||inv.external_id,'duplicate_billing','high',78,'Potential duplicate invoice',format('Invoice %s shares its customer, number and currency with another record.',inv.source_payload->>'number'),jsonb_build_array(jsonb_build_object('record_type','invoice','record_id',inv.external_id)),jsonb_build_object('matching_number',inv.source_payload->>'number','matching_records',n+1),'Compare original invoice documents and ledger entries. Void or correct only after authorised review.'); end if;
   end if;
  end loop;
  for con in select external_id,source_payload from public.operational_source_records where organization_id=org.organization_id and record_type='contract' loop
   if private.try_operational_timestamp(con.source_payload->>'renewal_at') is null then continue; end if;
   days_to_renewal:=floor(extract(epoch from(private.try_operational_timestamp(con.source_payload->>'renewal_at')-now()))/86400)::integer;
   if days_to_renewal between 0 and 90 and lower(coalesce(con.source_payload->>'status','active')) not in('terminated','expired') then
    perform private.record_operational_finding(org.organization_id,run_id,'renewal-window:'||con.external_id,'renewal_risk',case when private.try_operational_timestamp(con.source_payload->>'notice_deadline_at')<now() then 'critical' when days_to_renewal<=30 then 'high' else 'medium' end,case when private.try_operational_timestamp(con.source_payload->>'notice_deadline_at')<now() then 92 when days_to_renewal<=30 then 82 else 62 end,'Contract renewal requires attention','The contract renews in '||days_to_renewal||' day(s). Confirm the notice mechanics and current agreement.',jsonb_build_array(jsonb_build_object('record_type','contract','record_id',con.external_id)),jsonb_build_object('days_to_renewal',days_to_renewal,'notice_deadline',con.source_payload->>'notice_deadline_at','annual_value',private.try_operational_numeric(con.source_payload->>'annual_value'),'currency',con.source_payload->>'currency'),'Inspect the executed agreement, confirm renewal and notice dates, and assign an accountable owner.');
   end if;
  end loop;
  for com in select external_id,source_payload from public.operational_source_records where organization_id=org.organization_id and record_type='commitment' loop
   if private.try_operational_timestamp(com.source_payload->>'due_at') is null then continue; end if;
   days_overdue:=floor(extract(epoch from(now()-private.try_operational_timestamp(com.source_payload->>'due_at')))/86400)::integer;
   if days_overdue>0 and lower(coalesce(com.source_payload->>'status','')) not in('complete','completed','done','cancelled','canceled') then
    perform private.record_operational_finding(org.organization_id,run_id,'overdue-commitment:'||com.external_id,'commitment_breach',case when days_overdue>=7 then 'high' else 'medium' end,least(90,55+least(35,days_overdue)),'Overdue business commitment',coalesce(com.source_payload->>'title',com.external_id)||' is overdue by '||days_overdue||' day(s).',jsonb_build_array(jsonb_build_object('record_type','commitment','record_id',com.external_id)),jsonb_build_object('days_overdue',days_overdue,'status',com.source_payload->>'status'),'Confirm the commitment owner and delivery evidence; record a corrective action and revised date only when agreed.');
   end if;
  end loop;
  select count(*) into active_count from public.operational_findings where organization_id=org.organization_id and detection_state='active';
  select jsonb_build_object('active',active_count,'critical',(select count(*) from public.operational_findings where organization_id=org.organization_id and detection_state='active' and severity='critical'),'high',(select count(*) from public.operational_findings where organization_id=org.organization_id and detection_state='active' and severity='high'),'medium',(select count(*) from public.operational_findings where organization_id=org.organization_id and detection_state='active' and severity='medium'),'low',(select count(*) from public.operational_findings where organization_id=org.organization_id and detection_state='active' and severity='low')) into f_counts;
  update public.operational_monitor_runs set status='completed',source_counts=src_counts,finding_counts=f_counts,completed_at=now() where id=run_id;
  result:=result||jsonb_build_array(jsonb_build_object('organization_id',org.organization_id,'run_id',run_id,'source_counts',src_counts,'finding_counts',f_counts));total:=total+1;
 end loop;
 return jsonb_build_object('organizations_scanned',total,'results',result,'generated_at',now());
end; $$;
revoke all on function private.try_operational_timestamp(text) from public,anon,authenticated;
revoke all on function private.try_operational_numeric(text) from public,anon,authenticated;
revoke all on function private.record_operational_finding(uuid,uuid,text,text,text,integer,text,text,jsonb,jsonb,text) from public,anon,authenticated;
revoke all on function private.run_operational_monitor_cycle() from public,anon,authenticated;
do $$ declare existing_job bigint; begin select jobid into existing_job from cron.job where jobname='vishn-operational-monitor'; if existing_job is not null then perform cron.unschedule(existing_job); end if; perform cron.schedule('vishn-operational-monitor','*/5 * * * *','select private.run_operational_monitor_cycle();'); end; $$;