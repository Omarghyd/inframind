-- InfraMind: helper functions and updated_at triggers

create or replace function current_org_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select organisation_id
  from organisation_members
  where user_id = auth.uid() and status = 'active'
  limit 1
$$;

create or replace function current_org_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role
  from organisation_members
  where user_id = auth.uid() and status = 'active'
  limit 1
$$;

create or replace function is_org_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select current_org_role() = 'org_admin'
$$;

create or replace function is_knowledge_manager_or_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select current_org_role() in ('org_admin', 'knowledge_manager')
$$;

create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'organisations', 'user_profiles', 'business_areas', 'organisation_members', 'utility_sites',
    'assets', 'systems', 'experts', 'knowledge_risks', 'knowledge_programmes', 'knowledge_topics',
    'interview_sessions', 'interview_summaries', 'knowledge_records', 'knowledge_disagreements'
  ]
  loop
    execute format('create trigger trg_set_updated_at before update on %I for each row execute function set_updated_at()', t);
  end loop;
end $$;
