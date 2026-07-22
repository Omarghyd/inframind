-- InfraMind: knowledge risks, capture programmes, programme experts, topics

create table knowledge_risks (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references organisations(id) on delete cascade,
  knowledge_area text not null,
  description text,
  business_area_id uuid references business_areas(id) on delete set null,
  related_site_ids uuid[] not null default '{}',
  related_asset_ids uuid[] not null default '{}',
  related_system_ids uuid[] not null default '{}',
  primary_expert_id uuid references experts(id) on delete set null,
  secondary_expert_ids uuid[] not null default '{}',
  operational_criticality text not null check (operational_criticality in ('low', 'medium', 'high', 'critical')),
  safety_impact text not null check (safety_impact in ('none', 'low', 'medium', 'high')),
  regulatory_impact text not null check (regulatory_impact in ('none', 'low', 'medium', 'high')),
  expert_count integer not null default 1,
  capture_progress numeric not null default 0 check (capture_progress between 0 and 100),
  validation_status text not null default 'not_started' check (validation_status in ('not_started', 'in_progress', 'partially_validated', 'validated')),
  expected_departure_date date,
  last_review_date date,
  frequency_of_use text not null default 'occasional' check (frequency_of_use in ('rare', 'occasional', 'frequent', 'constant')),
  overall_risk_rating text not null check (overall_risk_rating in ('low', 'medium', 'high', 'critical')),
  risk_score numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table knowledge_programmes (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references organisations(id) on delete cascade,
  knowledge_risk_id uuid references knowledge_risks(id) on delete set null,
  name text not null,
  description text,
  business_objective text,
  business_area_id uuid references business_areas(id) on delete set null,
  site_id uuid references utility_sites(id) on delete set null,
  region text,
  related_asset_ids uuid[] not null default '{}',
  related_system_ids uuid[] not null default '{}',
  knowledge_manager_id uuid references auth.users(id),
  start_date date,
  target_completion_date date,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'critical')),
  status text not null default 'draft' check (status in ('draft', 'active', 'paused', 'awaiting_review', 'completed', 'archived')),
  progress numeric not null default 0 check (progress between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table programme_experts (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references knowledge_programmes(id) on delete cascade,
  expert_id uuid not null references experts(id) on delete cascade,
  role_in_programme text,
  created_at timestamptz not null default now(),
  unique (programme_id, expert_id)
);

create table knowledge_topics (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references knowledge_programmes(id) on delete cascade,
  title text not null,
  description text,
  sequence_order integer not null default 0,
  status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'covered', 'gap_identified')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_risks_org on knowledge_risks(organisation_id);
create index idx_risks_rating on knowledge_risks(overall_risk_rating);
create index idx_programmes_org on knowledge_programmes(organisation_id);
create index idx_programmes_status on knowledge_programmes(status);
create index idx_programme_experts_programme on programme_experts(programme_id);
create index idx_topics_programme on knowledge_topics(programme_id);
