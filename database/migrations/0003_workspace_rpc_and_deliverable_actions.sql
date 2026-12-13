alter table public.orchestration_cycles add column if not exists executive_summary text;
alter table public.tasks add column if not exists recommendation_id uuid references public.recommendations(id) on delete set null;
create unique index if not exists one_task_per_recommendation on public.tasks(recommendation_id);
drop policy if exists "authenticated user may claim new organization as owner" on public.organization_members;
drop policy if exists "org members create organizations" on public.organizations;
create or replace function public.create_organization(p_name text,p_slug text,p_industry text default 'service_business')
returns uuid language plpgsql security definer set search_path=public
as $$
declare new_org uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if length(trim(p_name))<2 or length(trim(p_name))>100 then raise exception 'Organization name must be 2 to 100 characters'; end if;
 if p_slug !~ '^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]
 insert into public.organizations(name,slug,industry) values(trim(p_name),p_slug,p_industry) returning id into new_org;
 insert into public.organization_members(organization_id,user_id,role) values(new_org,auth.uid(),'owner');
 insert into public.organization_settings(organization_id) values(new_org);
 insert into public.activity_logs(organization_id,actor_user_id,actor_type,action,entity_type,entity_id)
 values(new_org,auth.uid(),'user','organization_created','organization',new_org);
 return new_org;
end; $$;
revoke all on function public.create_organization(text,text,text) from public;
grant execute on function public.create_organization(text,text,text) to authenticated;
create or replace function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at=now();return new;end $$;
do $$ declare t text; begin foreach t in array array['organizations','clients','projects','tasks','opportunities','organization_settings'] loop execute format('drop trigger if exists set_updated_at on public.%I',t);execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',t);end loop;end $$;
 then raise exception 'Invalid organization slug'; end if;
 if p_industry not in ('recruitment','marketing_agency','web_agency','consulting','service_business') then raise exception 'Unsupported industry'; end if;
 insert into public.organizations(name,slug,industry) values(trim(p_name),p_slug,p_industry) returning id into new_org;
 insert into public.organization_members(organization_id,user_id,role) values(new_org,auth.uid(),'owner');
 insert into public.organization_settings(organization_id) values(new_org);
 insert into public.activity_logs(organization_id,actor_user_id,actor_type,action,entity_type,entity_id)
 values(new_org,auth.uid(),'user','organization_created','organization',new_org);
 return new_org;
end; $$;
revoke all on function public.create_organization(text,text,text) from public;
grant execute on function public.create_organization(text,text,text) to authenticated;
create or replace function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at=now();return new;end $$;
do $$ declare t text; begin foreach t in array array['organizations','clients','projects','tasks','opportunities','organization_settings'] loop execute format('drop trigger if exists set_updated_at on public.%I',t);execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',t);end loop;end $$;
