create unique index if not exists billing_one_current_subscription_per_workspace
 on public.billing_subscriptions(organization_id)
 where status in('approval_pending','active');
