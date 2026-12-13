alter table public.recommendations
 add column if not exists priority_score smallint not null default 0
 check(priority_score between 0 and 100);
create index if not exists recommendations_org_priority_idx
 on public.recommendations(organization_id,priority_score desc,published_at desc)
 where status='published';

drop policy if exists "members create intelligence conversations" on public.intelligence_conversations;
create policy "members create intelligence conversations"
 on public.intelligence_conversations for insert
 with check(private.is_org_member(organization_id) and created_by=(select auth.uid()));
