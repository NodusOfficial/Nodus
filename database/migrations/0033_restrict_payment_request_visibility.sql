drop policy if exists manual_payment_requests_member_read on public.manual_payment_requests;
create policy manual_payment_requests_owner_read on public.manual_payment_requests for select to authenticated using(exists(select 1 from public.organization_members m where m.organization_id=manual_payment_requests.organization_id and m.user_id=auth.uid() and m.role in('owner','admin')));
