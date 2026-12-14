create unique index if not exists manual_payment_requests_one_pending_per_org_idx on public.manual_payment_requests(organization_id) where status='pending';
create unique index if not exists manual_payment_requests_unique_transaction_idx on public.manual_payment_requests(lower(transaction_reference));
