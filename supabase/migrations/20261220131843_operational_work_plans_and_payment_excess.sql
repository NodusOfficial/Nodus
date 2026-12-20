alter table public.operational_findings
  add column if not exists assigned_worker text,
  add column if not exists required_capability text,
  add column if not exists operation_objective text,
  add column if not exists work_steps jsonb not null default '[]'::jsonb,
  add column if not exists acceptance_criteria jsonb not null default '[]'::jsonb,
  add column if not exists authority_boundary text;

create or replace function private.operational_plan_for_category(p_category text)
returns jsonb language sql immutable set search_path = ''
as $$
select case p_category
 when 'overdue_receivable' then jsonb_build_object('worker','receivables_reconciler','capability','invoice_payment_reconciliation','objective','Establish the valid outstanding balance and prepare an authorised collection next step.','steps',jsonb_build_array('Reconcile the invoice against available receipts, credits and adjustments.','Check disputes, customer communications and payment status in the authoritative system.','Record the supported balance and prepare an owner-assigned next action.'),'acceptance',jsonb_build_array('Invoice identity is confirmed against the source ledger.','Receipts, credits and adjustments are reconciled in the same currency.','A named owner and dated next action are recorded, or the unresolved reason is retained.'),'authority','Internal investigation and task preparation only. Customer contact, ledger changes and write-offs require separate authorisation.')
 when 'unallocated_cash' then jsonb_build_object('worker','cash_allocation_specialist','capability','cash_allocation_review','objective','Identify the correct destination of an unallocated receipt without guessing its allocation.','steps',jsonb_build_array('Inspect payment reference and remittance evidence.','Search authorised receivables records for payer, amount, currency and reference matches.','Prepare a supported proposed allocation or retain the receipt as unresolved.'),'acceptance',jsonb_build_array('Bank receipt and payer identity are confirmed.','Any invoice match is supported by source evidence.','No allocation is posted without approval.'),'authority','Investigation and proposed allocation only. Posting or moving cash requires separate authorisation.')
 when 'payment_reconciliation' then jsonb_build_object('worker','payment_reconciliation_specialist','capability','payment_excess_review','objective','Resolve a payment-to-invoice mismatch or excess without changing the ledger prematurely.','steps',jsonb_build_array('Reconcile all receipts, credits and adjustments for the invoice.','Check for duplicate receipts, credit notes and allocation errors.','Prepare a supported correction recommendation for authorised review.'),'acceptance',jsonb_build_array('Relevant receipt and credit records are accounted for.','The excess calculation is reproducible.','No refund or ledger correction is executed without approval.'),'authority','Analysis and recommendation only. Refunds and ledger changes require separate authorisation.')
 when 'duplicate_billing' then jsonb_build_object('worker','billing_integrity_specialist','capability','duplicate_invoice_review','objective','Determine whether matching invoice records represent duplicate billing or a legitimate repeat.','steps',jsonb_build_array('Retrieve both original invoice documents and ledger entries.','Compare customer, invoice number, currency, issue date, line items and status.','Record the conclusion and route any correction for authorised approval.'),'acceptance',jsonb_build_array('Both source documents and ledger entries are inspected.','The duplicate determination is supported by source records.','Neither invoice is voided or altered by this operation.'),'authority','Comparison and recommendation only. Voiding or amending invoices requires approval.')
 when 'renewal_risk' then jsonb_build_object('worker','contract_monitor','capability','renewal_review','objective','Establish the contract renewal and notice position and assign an accountable decision.','steps',jsonb_build_array('Retrieve and inspect the executed agreement and amendments.','Confirm renewal date, notice mechanics, deadline and contract status.','Assign a renewal owner and record the decision deadline and evidence.'),'acceptance',jsonb_build_array('The executed agreement or authoritative contract record is inspected.','Renewal and notice dates are confirmed.','An accountable owner and dated decision are recorded.'),'authority','Review and internal planning only. Notices, amendments and termination require authorised approval.')
 when 'commitment_breach' then jsonb_build_object('worker','commitment_monitor','capability','commitment_status_review','objective','Establish the current status of an overdue business commitment and agree a corrective action.','steps',jsonb_build_array('Confirm the commitment, owner, due date and current status.','Collect delivery evidence and relevant stakeholder communications.','Record verified status and prepare corrective action for owner review.'),'acceptance',jsonb_build_array('The commitment and accountable owner are confirmed.','Completion or non-completion is supported by evidence.','Any revised commitment is explicitly agreed and recorded.'),'authority','Internal investigation and corrective-action preparation only. External promises or contractual changes require approval.')
 else null end;
$$;

create or replace function private.attach_operational_plan()
returns trigger language plpgsql set search_path = ''
as $$
declare plan jsonb;
begin
 plan:=private.operational_plan_for_category(new.category);
 if plan is null then return new; end if;
 new.assigned_worker:=plan->>'worker';
 new.required_capability:=plan->>'capability';
 new.operation_objective:=plan->>'objective';
 new.work_steps:=plan->'steps';
 new.acceptance_criteria:=plan->'acceptance';
 new.authority_boundary:=plan->>'authority';
 return new;
end;
$$;
drop trigger if exists attach_operational_plan on public.operational_findings;
create trigger attach_operational_plan before insert or update of category on public.operational_findings
for each row execute function private.attach_operational_plan();
revoke all on function private.operational_plan_for_category(text) from public,anon,authenticated;
revoke all on function private.attach_operational_plan() from public,anon,authenticated;

do $$
declare d text; old_expr text; new_expr text;
begin
 old_expr:=$old$outstanding := greatest(0, private.try_operational_numeric(inv.source_payload->>'amount') - paid);$old$;
 new_expr:=old_expr||$new$
      if paid > private.try_operational_numeric(inv.source_payload->>'amount') then
        perform private.record_operational_finding(
          org.organization_id, run_id, 'payment-excess:'||inv.external_id,
          'payment_reconciliation','high',75,'Payments exceed invoice amount',
          format('Recorded payments exceed invoice %s by %s %s.',coalesce(inv.source_payload->>'number',inv.external_id),round(paid-private.try_operational_numeric(inv.source_payload->>'amount'),2),coalesce(inv.source_payload->>'currency','')),
          jsonb_build_array(jsonb_build_object('record_type','invoice','record_id',inv.external_id)),
          jsonb_build_object('invoice_amount',private.try_operational_numeric(inv.source_payload->>'amount'),'matched_payments',paid,'excess',round(paid-private.try_operational_numeric(inv.source_payload->>'amount'),2)),
          'Reconcile receipts, credits and ledger allocations before issuing any refund or changing balances.'
        );
      end if;
 $new$;
 foreach d in array array[
  pg_get_functiondef('private.run_operational_monitor_cycle()'::regprocedure),
  pg_get_functiondef('private.run_operational_monitor_cycle(uuid)'::regprocedure)
 ] loop
  if position(old_expr in d)=0 then raise exception 'Could not locate invoice balance calculation in monitor function'; end if;
  d:=replace(d,old_expr,new_expr);
  execute d;
 end loop;
end $$;