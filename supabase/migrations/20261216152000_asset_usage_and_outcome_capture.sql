-- Asset usage includes observed views and stronger interaction signals.
-- Preserve the existing view column names and order for API compatibility.
create or replace view public.operational_asset_performance
with (security_invoker=true) as
with usage as (
  select organization_id,asset_id,
    least(100,(count(*) filter(where event_type='viewed')*5
      + count(*) filter(where event_type in ('used','action_taken','shared','exported'))*15))::numeric as usage_score,
    count(*) as usage_events,
    count(*) filter(where event_type='viewed') as view_events,
    count(*) filter(where event_type in ('used','action_taken','shared','exported')) as interaction_events
  from public.operational_asset_usage_events
  group by organization_id,asset_id
), feedback as (
  select organization_id,asset_id,avg(user_feedback_score) user_feedback_score,
    avg(outcome_improvement_score) outcome_score,count(*) feedback_count
  from public.operational_asset_feedback
  group by organization_id,asset_id
)
select a.organization_id,a.id asset_id,a.asset_type,a.title,
  coalesce(u.usage_score,0) usage_score,
  f.outcome_score outcome_score,
  f.user_feedback_score user_feedback_score,
  coalesce(u.usage_events,0) usage_events,
  f.feedback_count,
  case when f.outcome_score is null or f.user_feedback_score is null then null
    else round((0.4*coalesce(u.usage_score,0)+0.4*f.outcome_score+0.2*f.user_feedback_score)::numeric,2)
  end as asset_score,
  case when f.outcome_score is null or f.user_feedback_score is null then 'insufficient_feedback'
    when (0.4*coalesce(u.usage_score,0)+0.4*f.outcome_score+0.2*f.user_feedback_score)<40 then 'redesign'
    when (0.4*coalesce(u.usage_score,0)+0.4*f.outcome_score+0.2*f.user_feedback_score)>=75 then 'replicate_pattern'
    else 'monitor' end as learning_signal,
  coalesce(u.view_events,0) view_events,
  coalesce(u.interaction_events,0) interaction_events
from public.operational_assets a
left join usage u on u.organization_id=a.organization_id and u.asset_id=a.id
left join feedback f on f.organization_id=a.organization_id and f.asset_id=a.id;
grant select on public.operational_asset_performance to authenticated;
