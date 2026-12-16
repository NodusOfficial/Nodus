-- NODUS measurable learning loop: prediction ledger, observed outcomes, calibration, asset feedback.
-- Additive migration. Historical recommendations are never rewritten to fabricate predictions.

alter table public.recommendations
  add column if not exists expected_outcome text,
  add column if not exists predicted_impact numeric,
  add column if not exists worker_type text,
  add column if not exists customer_id uuid references public.clients(id) on delete set null,
  add column if not exists supporting_evidence jsonb not null default '[]'::jsonb,
  add column if not exists contradicting_evidence jsonb not null default '[]'::jsonb,
  add column if not exists missing_evidence jsonb not null default '[]'::jsonb;

alter table public.recommendation_outcomes
  add column if not exists outcome_observed_at timestamptz,
  add column if not exists actual_impact numeric,
  add column if not exists prediction_correct boolean,
  add column if not exists outcome_evidence jsonb not null default '[]'::jsonb;

-- The existing RLS policies already constrain these reads and writes by tenant and role.
-- Table privileges are also required for the SECURITY INVOKER observation RPC and workspace UI.
grant select,insert on public.recommendation_feedback to authenticated;

create index if not exists recommendations_learning_dimensions_idx
  on public.recommendations(organization_id,source_finding_type,worker_type,customer_id,created_at desc);
create index if not exists recommendation_outcomes_learning_idx
  on public.recommendation_outcomes(organization_id,outcome_observed_at desc)
  where prediction_correct is not null;

create table if not exists public.operational_asset_usage_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  asset_id uuid not null references public.operational_assets(id) on delete cascade,
  event_type text not null check (event_type in ('viewed','used','action_taken','shared','exported')),
  actor_user_id uuid references auth.users(id) on delete set null,
  event_context jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists operational_asset_usage_org_asset_idx
  on public.operational_asset_usage_events(organization_id,asset_id,created_at desc);
alter table public.operational_asset_usage_events enable row level security;
drop policy if exists "members read asset usage" on public.operational_asset_usage_events;
create policy "members read asset usage" on public.operational_asset_usage_events
  for select to authenticated using (private.is_org_member(organization_id));
drop policy if exists "editors record asset usage" on public.operational_asset_usage_events;
create policy "editors record asset usage" on public.operational_asset_usage_events
  for insert to authenticated with check (
    private.is_org_member(organization_id)
    and actor_user_id = (select auth.uid())
    and exists (
      select 1 from public.operational_assets a
      where a.id=asset_id and a.organization_id=operational_asset_usage_events.organization_id
    )
  );
grant select,insert on public.operational_asset_usage_events to authenticated;

create table if not exists public.operational_asset_feedback (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  asset_id uuid not null references public.operational_assets(id) on delete cascade,
  user_feedback_score numeric not null check (user_feedback_score between 0 and 100),
  outcome_improvement_score numeric check (outcome_improvement_score between 0 and 100),
  note text check (note is null or length(note)<=2000),
  evidence_refs jsonb not null default '[]'::jsonb,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);
create index if not exists operational_asset_feedback_org_asset_idx
  on public.operational_asset_feedback(organization_id,asset_id,created_at desc);
alter table public.operational_asset_feedback enable row level security;
drop policy if exists "members read asset feedback" on public.operational_asset_feedback;
create policy "members read asset feedback" on public.operational_asset_feedback
  for select to authenticated using (private.is_org_member(organization_id));
drop policy if exists "editors submit asset feedback" on public.operational_asset_feedback;
create policy "editors submit asset feedback" on public.operational_asset_feedback
  for insert to authenticated with check (
    private.is_org_editor(organization_id)
    and created_by = (select auth.uid())
    and exists (
      select 1 from public.operational_assets a
      where a.id=asset_id and a.organization_id=operational_asset_feedback.organization_id
    )
  );
grant select,insert on public.operational_asset_feedback to authenticated;

create table if not exists public.recommendation_calibration_runs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  dimension_type text not null check (dimension_type in ('type','worker','customer','industry')),
  dimension_key text not null,
  window_start date not null,
  window_end date not null,
  total_predictions integer not null check (total_predictions>=0),
  correct_predictions integer not null check (correct_predictions>=0 and correct_predictions<=total_predictions),
  prediction_accuracy numeric,
  mean_predicted_confidence numeric,
  confidence_adjustment numeric not null default 0 check (confidence_adjustment between -0.1 and 0.1),
  created_at timestamptz not null default now(),
  unique (organization_id,dimension_type,dimension_key,window_start,window_end)
);
create index if not exists recommendation_calibration_lookup_idx
  on public.recommendation_calibration_runs(organization_id,dimension_type,dimension_key,created_at desc);
alter table public.recommendation_calibration_runs enable row level security;
drop policy if exists "members read calibration runs" on public.recommendation_calibration_runs;
create policy "members read calibration runs" on public.recommendation_calibration_runs
  for select to authenticated using (private.is_org_member(organization_id));
grant select on public.recommendation_calibration_runs to authenticated;

-- Attach the deterministic finding's actual source context to each prediction.
-- Contradiction checks are explicitly marked as not evaluated; an empty array is not treated as proof of no contradiction.
create or replace function private.enrich_recommendation_learning_context()
returns trigger
language plpgsql
security invoker
set search_path to public,private
as $function$
declare
  v_source_id uuid;
  v_customer_id uuid;
  v_source_table text := new.verification_result->>'source_table';
  v_source_field text := new.verification_result->>'source_field';
  v_verified_at timestamptz;
begin
  begin
    v_source_id := nullif(new.source_finding_id,'')::uuid;
  exception when invalid_text_representation then
    v_source_id := null;
  end;

  if new.worker_type is null then
    new.worker_type := case
      when new.source_finding_type in ('overdue_opportunity_followup','opportunity_no_next_step') then 'revenue'
      when new.source_finding_type='neglected_client' then 'customer'
      when new.source_finding_type in ('overdue_task','stalled_project') then 'execution'
      else 'coordinator' end;
  end if;

  if new.expected_outcome is null then
    new.expected_outcome := case new.source_finding_type
      when 'overdue_task' then 'The task is completed or assigned a confirmed revised deadline.'
      when 'neglected_client' then 'The latest customer interaction is confirmed and the next account action is recorded.'
      when 'stalled_project' then 'Project status is confirmed and a dated next milestone is recorded.'
      when 'overdue_opportunity_followup' then 'The opportunity receives a confirmed follow-up and an accountable next step.'
      when 'opportunity_no_next_step' then 'The opportunity receives an owner and a dated next step.'
      else 'The recommended action is reviewed and its operational result is recorded.' end;
  end if;

  if new.customer_id is null and v_source_id is not null then
    if new.source_finding_type='neglected_client' then
      v_customer_id := v_source_id;
    elsif new.source_finding_type='overdue_task' then
      select client_id into v_customer_id from public.tasks
      where id=v_source_id and organization_id=new.organization_id;
    elsif new.source_finding_type='stalled_project' then
      select client_id into v_customer_id from public.projects
      where id=v_source_id and organization_id=new.organization_id;
    elsif new.source_finding_type in ('overdue_opportunity_followup','opportunity_no_next_step') then
      select client_id into v_customer_id from public.opportunities
      where id=v_source_id and organization_id=new.organization_id;
    end if;
    new.customer_id := v_customer_id;
  end if;

  if jsonb_typeof(new.verification_result)='object' then
    begin
      v_verified_at := nullif(new.verification_result->>'verified_at','')::timestamptz;
    exception when invalid_datetime_format then
      v_verified_at := null;
    end;
    if jsonb_typeof(new.supporting_evidence) is distinct from 'array' then
      new.supporting_evidence := '[]'::jsonb;
    end if;
    if jsonb_array_length(new.supporting_evidence)=0 then
      new.supporting_evidence := jsonb_build_array(jsonb_build_object(
        'source_table',v_source_table,'source_id',v_source_id,
        'source_field',v_source_field,'observed_value',new.verification_result->'observed_value',
        'observed_at',v_verified_at,'verification_method',new.verification_result->>'method'
      ));
    end if;
  end if;

  if jsonb_typeof(new.missing_evidence) is distinct from 'array' then
    new.missing_evidence := '[]'::jsonb;
  end if;
  if jsonb_array_length(new.missing_evidence)=0 then
    new.missing_evidence := jsonb_build_array(jsonb_build_object(
      'category','independent_contradiction_check','status','not_evaluated',
      'reason','This deterministic rule rechecks its source predicate but does not query independent sources for contradictory evidence.'
    ));
  end if;
  return new;
end;
$function$;

drop trigger if exists enrich_recommendation_learning_context on public.recommendations;
create trigger enrich_recommendation_learning_context
before insert on public.recommendations
for each row execute function private.enrich_recommendation_learning_context();

create unique index if not exists recommendation_outcomes_one_scored_prediction_idx
  on public.recommendation_outcomes(organization_id,recommendation_id)
  where prediction_correct is not null;

create or replace view public.recommendation_prediction_accuracy
with (security_invoker=true) as
with scored as (
  select distinct on (organization_id,recommendation_id)
    organization_id,recommendation_id,prediction_correct
  from public.recommendation_outcomes
  where prediction_correct is not null
  order by organization_id,recommendation_id,outcome_observed_at desc nulls last,created_at desc
)
select
  r.organization_id,r.source_finding_type,r.worker_type,r.customer_id,o.industry,
  count(*) as evaluated_predictions,
  count(*) filter (where s.prediction_correct is true) as correct_predictions,
  count(*) filter (where s.prediction_correct is true)::numeric/nullif(count(*),0) as prediction_accuracy
from public.recommendations r
join scored s on s.organization_id=r.organization_id and s.recommendation_id=r.id
join public.organizations o on o.id=r.organization_id
group by r.organization_id,r.source_finding_type,r.worker_type,r.customer_id,o.industry;

grant select on public.recommendation_prediction_accuracy to authenticated;

create or replace function public.record_recommendation_observation(
  p_organization_id uuid,
  p_recommendation_id uuid,
  p_outcome text,
  p_actual_impact numeric default null,
  p_prediction_correct boolean default null,
  p_evidence jsonb default '[]'::jsonb,
  p_note text default null
) returns uuid
language plpgsql
security invoker
set search_path to public,private
as $function$
declare
  v_id uuid;
begin
  if auth.uid() is null or not private.is_org_editor(p_organization_id) then
    raise exception 'Organization editor access required';
  end if;
  if p_outcome not in ('accepted','rejected','ignored','completed') then
    raise exception 'Unsupported recommendation outcome';
  end if;
  if p_evidence is null or jsonb_typeof(p_evidence)<>'array' then
    raise exception 'Outcome evidence must be a JSON array';
  end if;
  if p_prediction_correct is not null and jsonb_array_length(p_evidence)=0 then
    raise exception 'Evidence is required to score prediction correctness';
  end if;
  if p_note is not null and length(p_note)>2000 then
    raise exception 'Outcome note exceeds 2000 characters';
  end if;
  if not exists (
    select 1 from public.recommendations
    where id=p_recommendation_id and organization_id=p_organization_id
  ) then raise exception 'Recommendation not found in this organization'; end if;

  insert into public.recommendation_outcomes(
    organization_id,recommendation_id,created_by,outcome,note,
    outcome_observed_at,actual_impact,prediction_correct,outcome_evidence
  ) values (
    p_organization_id,p_recommendation_id,auth.uid(),p_outcome,left(p_note,2000),
    now(),p_actual_impact,p_prediction_correct,coalesce(p_evidence,'[]'::jsonb)
  ) returning id into v_id;

  insert into public.recommendation_feedback(
    organization_id,recommendation_id,feedback_status,feedback_note,created_by
  ) values (
    p_organization_id,p_recommendation_id,p_outcome,left(p_note,2000),auth.uid()
  );
  return v_id;
end;
$function$;

revoke all on function public.record_recommendation_observation(uuid,uuid,text,numeric,boolean,jsonb,text) from public,anon;
grant execute on function public.record_recommendation_observation(uuid,uuid,text,numeric,boolean,jsonb,text) to authenticated;

create or replace function public.record_operational_asset_feedback(
  p_organization_id uuid,
  p_asset_id uuid,
  p_user_feedback_score numeric,
  p_outcome_improvement_score numeric default null,
  p_note text default null,
  p_evidence_refs jsonb default '[]'::jsonb
) returns uuid
language plpgsql
security invoker
set search_path to public,private
as $function$
declare v_id uuid;
begin
  if auth.uid() is null or not private.is_org_editor(p_organization_id) then
    raise exception 'Organization editor access required';
  end if;
  if p_user_feedback_score is null or p_user_feedback_score not between 0 and 100 then
    raise exception 'User feedback score must be between 0 and 100';
  end if;
  if p_outcome_improvement_score is not null and p_outcome_improvement_score not between 0 and 100 then
    raise exception 'Outcome improvement score must be between 0 and 100';
  end if;
  if p_note is not null and length(p_note)>2000 then raise exception 'Note exceeds 2000 characters'; end if;
  if not exists(select 1 from public.operational_assets where id=p_asset_id and organization_id=p_organization_id) then
    raise exception 'Operational asset not found in this organization';
  end if;
  insert into public.operational_asset_feedback(
    organization_id,asset_id,user_feedback_score,outcome_improvement_score,note,evidence_refs,created_by
  ) values (
    p_organization_id,p_asset_id,p_user_feedback_score,p_outcome_improvement_score,
    left(p_note,2000),coalesce(p_evidence_refs,'[]'::jsonb),auth.uid()
  ) returning id into v_id;
  return v_id;
end;
$function$;
revoke all on function public.record_operational_asset_feedback(uuid,uuid,numeric,numeric,text,jsonb) from public,anon;
grant execute on function public.record_operational_asset_feedback(uuid,uuid,numeric,numeric,text,jsonb) to authenticated;

create or replace function public.calibrate_recommendation_confidence(
  p_organization_id uuid,
  p_window_start date default (date_trunc('month',now()) - interval '1 month')::date,
  p_window_end date default date_trunc('month',now())::date
) returns integer
language plpgsql
security invoker
set search_path to public,private
as $function$
declare v_rows integer;
begin
  if auth.uid() is null or not private.is_org_admin(p_organization_id) then
    raise exception 'Organization administrator access required';
  end if;
  if p_window_end<=p_window_start then raise exception 'Calibration window must be positive'; end if;

  with evaluated as (
    select r.organization_id,r.source_finding_type,r.worker_type,r.customer_id,
      o.industry,s.prediction_correct,r.confidence
    from public.recommendations r
    join (
      select distinct on (organization_id,recommendation_id)
        organization_id,recommendation_id,prediction_correct,outcome_observed_at,created_at
      from public.recommendation_outcomes
      where prediction_correct is not null
      order by organization_id,recommendation_id,outcome_observed_at desc nulls last,created_at desc
    ) s on s.organization_id=r.organization_id and s.recommendation_id=r.id
    join public.organizations o on o.id=r.organization_id
    where r.organization_id=p_organization_id
      and s.outcome_observed_at>=p_window_start
      and s.outcome_observed_at<p_window_end
  ), dimensions as (
    select 'type'::text dimension_type,source_finding_type dimension_key,
      count(*) total,count(*) filter(where prediction_correct) correct,avg(confidence) mean_confidence from evaluated group by source_finding_type
    union all
    select 'worker',coalesce(worker_type,'unassigned'),count(*),count(*) filter(where prediction_correct),avg(confidence) from evaluated group by worker_type
    union all
    select 'customer',coalesce(customer_id::text,'unassigned'),count(*),count(*) filter(where prediction_correct),avg(confidence) from evaluated group by customer_id
    union all
    select 'industry',industry,count(*),count(*) filter(where prediction_correct),avg(confidence) from evaluated group by industry
  )
  insert into public.recommendation_calibration_runs(
    organization_id,dimension_type,dimension_key,window_start,window_end,
    total_predictions,correct_predictions,prediction_accuracy,mean_predicted_confidence,confidence_adjustment
  )
  select p_organization_id,dimension_type,dimension_key,p_window_start,p_window_end,total,correct,
    correct::numeric/nullif(total,0),mean_confidence,
    case when total>=5 then greatest(-0.1,least(0.1,(correct::numeric/nullif(total,0))-mean_confidence)) else 0 end
  from dimensions
  on conflict (organization_id,dimension_type,dimension_key,window_start,window_end)
  do update set total_predictions=excluded.total_predictions,
    correct_predictions=excluded.correct_predictions,
    prediction_accuracy=excluded.prediction_accuracy,
    mean_predicted_confidence=excluded.mean_predicted_confidence,
    confidence_adjustment=excluded.confidence_adjustment,
    created_at=now();
  get diagnostics v_rows = row_count;
  return v_rows;
end;
$function$;
revoke all on function public.calibrate_recommendation_confidence(uuid,date,date) from public,anon;
grant execute on function public.calibrate_recommendation_confidence(uuid,date,date) to authenticated;

create or replace view public.operational_asset_performance
with (security_invoker=true) as
with usage as (
  select organization_id,asset_id,
    least(100,count(*) filter(where event_type in ('used','action_taken','shared','exported'))*10)::numeric as usage_score,
    count(*) as usage_events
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
  u.usage_events, f.feedback_count,
  case when f.outcome_score is null or f.user_feedback_score is null then null
    else round((0.4*coalesce(u.usage_score,0)+0.4*f.outcome_score+0.2*f.user_feedback_score)::numeric,2)
  end as asset_score,
  case when f.outcome_score is null or f.user_feedback_score is null then 'insufficient_feedback'
    when (0.4*coalesce(u.usage_score,0)+0.4*f.outcome_score+0.2*f.user_feedback_score)<40 then 'redesign'
    when (0.4*coalesce(u.usage_score,0)+0.4*f.outcome_score+0.2*f.user_feedback_score)>=75 then 'replicate_pattern'
    else 'monitor' end as learning_signal
from public.operational_assets a
left join usage u on u.organization_id=a.organization_id and u.asset_id=a.id
left join feedback f on f.organization_id=a.organization_id and f.asset_id=a.id;

grant select on public.operational_asset_performance to authenticated;

-- Apply only evidence-backed, sufficiently sampled calibration to future predictions.
-- Historical prediction confidence is immutable.
create or replace function private.apply_recommendation_calibration()
returns trigger
language plpgsql
security invoker
set search_path to public,private
as $function$
declare
  v_adjustment numeric := 0;
  v_dimensions integer := 0;
begin
  select coalesce(sum(latest.confidence_adjustment),0),count(*)
    into v_adjustment,v_dimensions
  from (
    select distinct on (dimension_type,dimension_key)
      dimension_type,dimension_key,confidence_adjustment,total_predictions
    from public.recommendation_calibration_runs
    where organization_id=new.organization_id
      and window_end<=current_date
      and total_predictions>=5
      and (
        (dimension_type='type' and dimension_key=new.source_finding_type)
        or (dimension_type='worker' and new.worker_type is not null and dimension_key=new.worker_type)
        or (dimension_type='customer' and new.customer_id is not null and dimension_key=new.customer_id::text)
        or (dimension_type='industry' and dimension_key=(select industry from public.organizations where id=new.organization_id))
      )
    order by dimension_type,dimension_key,created_at desc
  ) latest;
  if v_dimensions>0 then
    new.confidence:=greatest(0,least(1,new.confidence+v_adjustment/v_dimensions));
    new.confidence_basis:=coalesce(new.confidence_basis,'{}'::jsonb)
      || jsonb_build_object('calibration_applied',true,'calibration_adjustment',round(v_adjustment/v_dimensions,4),
        'calibration_dimensions',v_dimensions,'calibration_minimum_sample',5);
  end if;
  return new;
end;
$function$;

drop trigger if exists apply_recommendation_calibration on public.recommendations;
create trigger apply_recommendation_calibration
before insert on public.recommendations
for each row execute function private.apply_recommendation_calibration();

drop policy if exists "members update recommendation prediction scores" on public.recommendation_outcomes;
create policy "members update recommendation prediction scores"
  on public.recommendation_outcomes for update to authenticated
  using (private.is_org_editor(organization_id))
  with check (private.is_org_editor(organization_id));
grant update (prediction_correct,actual_impact,outcome_evidence,outcome_observed_at)
  on public.recommendation_outcomes to authenticated;

create or replace function public.score_recommendation_prediction(
  p_organization_id uuid,
  p_recommendation_id uuid,
  p_prediction_correct boolean,
  p_actual_impact numeric,
  p_evidence jsonb
) returns uuid
language plpgsql
security invoker
set search_path to public,private
as $function$
declare v_outcome_id uuid;
begin
  if auth.uid() is null or not private.is_org_editor(p_organization_id) then
    raise exception 'Organization editor access required';
  end if;
  if p_prediction_correct is null then raise exception 'Choose correct or incorrect; use outcome-only feedback when uncertain'; end if;
  if p_evidence is null or jsonb_typeof(p_evidence)<>'array' or jsonb_array_length(p_evidence)=0 then
    raise exception 'At least one evidence reference is required to score a prediction';
  end if;
  update public.recommendation_outcomes
  set prediction_correct=p_prediction_correct,
      actual_impact=p_actual_impact,
      outcome_evidence=p_evidence,
      outcome_observed_at=coalesce(outcome_observed_at,now())
  where id=(
    select id from public.recommendation_outcomes
    where organization_id=p_organization_id and recommendation_id=p_recommendation_id
    order by (prediction_correct is not null) desc,
      outcome_observed_at desc nulls last,created_at desc
    limit 1
  )
  returning id into v_outcome_id;
  if v_outcome_id is null then raise exception 'Record recommendation feedback before scoring its prediction'; end if;
  return v_outcome_id;
end;
$function$;
revoke all on function public.score_recommendation_prediction(uuid,uuid,boolean,numeric,jsonb) from public,anon;
grant execute on function public.score_recommendation_prediction(uuid,uuid,boolean,numeric,jsonb) to authenticated;

-- Monthly system calibration. The private entry point is not exposed to API roles;
-- the scheduler runs it as the database owner. No customer-facing request can invoke it.
create or replace function private.run_monthly_recommendation_calibration()
returns integer
language plpgsql
security definer
set search_path to public,private
as $function$
declare
  v_org record;
  v_start date := (date_trunc('month',now()) - interval '1 month')::date;
  v_end date := date_trunc('month',now())::date;
  v_rows integer := 0;
  v_changed integer := 0;
begin
  for v_org in select id from public.organizations where access_status<>'suspended'
  loop
    with evaluated as (
      select r.source_finding_type,r.worker_type,r.customer_id,o.industry,
        s.prediction_correct,r.confidence
      from public.recommendations r
      join (
        select distinct on (organization_id,recommendation_id)
          organization_id,recommendation_id,prediction_correct,outcome_observed_at,created_at
        from public.recommendation_outcomes
        where prediction_correct is not null
        order by organization_id,recommendation_id,outcome_observed_at desc nulls last,created_at desc
      ) s on s.organization_id=r.organization_id and s.recommendation_id=r.id
      join public.organizations o on o.id=r.organization_id
      where r.organization_id=v_org.id
        and s.outcome_observed_at>=v_start and s.outcome_observed_at<v_end
    ), dimensions as (
      select 'type'::text dimension_type,source_finding_type dimension_key,
        count(*) total,count(*) filter(where prediction_correct) correct,avg(confidence) mean_confidence
      from evaluated group by source_finding_type
      union all
      select 'worker',worker_type,count(*),count(*) filter(where prediction_correct),avg(confidence)
      from evaluated where worker_type is not null group by worker_type
      union all
      select 'customer',customer_id::text,count(*),count(*) filter(where prediction_correct),avg(confidence)
      from evaluated where customer_id is not null group by customer_id
      union all
      select 'industry',industry,count(*),count(*) filter(where prediction_correct),avg(confidence)
      from evaluated group by industry
    )
    insert into public.recommendation_calibration_runs(
      organization_id,dimension_type,dimension_key,window_start,window_end,
      total_predictions,correct_predictions,prediction_accuracy,mean_predicted_confidence,confidence_adjustment
    )
    select v_org.id,dimension_type,dimension_key,v_start,v_end,total,correct,
      correct::numeric/nullif(total,0),mean_confidence,
      case when total>=5 then greatest(-0.1,least(0.1,(correct::numeric/nullif(total,0))-mean_confidence)) else 0 end
    from dimensions
    on conflict (organization_id,dimension_type,dimension_key,window_start,window_end)
    do update set total_predictions=excluded.total_predictions,
      correct_predictions=excluded.correct_predictions,
      prediction_accuracy=excluded.prediction_accuracy,
      mean_predicted_confidence=excluded.mean_predicted_confidence,
      confidence_adjustment=excluded.confidence_adjustment,
      created_at=now();
    get diagnostics v_changed = row_count;
    v_rows := v_rows + v_changed;
  end loop;
  return v_rows;
end;
$function$;
revoke all on function private.run_monthly_recommendation_calibration() from public,anon,authenticated;

do $schedule$
declare v_job bigint;
begin
  if exists(select 1 from pg_extension where extname='pg_cron') then
    select jobid into v_job from cron.job where jobname='nodus-monthly-calibration' limit 1;
    if v_job is not null then perform cron.unschedule(v_job); end if;
    perform cron.schedule(
      'nodus-monthly-calibration',
      '0 2 1 * *',
      'select private.run_monthly_recommendation_calibration();'
    );
  end if;
end
$schedule$;
