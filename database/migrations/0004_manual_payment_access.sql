alter table public.organizations add column if not exists plan text check(plan in('starter','growth'));
alter table public.organizations add column if not exists access_status text not null default 'pending_payment' check(access_status in('pending_payment','active','suspended'));
create index if not exists payment_verifications_status_idx on public.payment_verifications(status,created_at desc);
