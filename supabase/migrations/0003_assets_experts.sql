-- InfraMind: assets, systems, experts, expertise areas

create table assets (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references organisations(id) on delete cascade,
  site_id uuid references utility_sites(id) on delete set null,
  name text not null,
  asset_class text,
  description text,
  criticality text check (criticality in ('low', 'medium', 'high', 'critical')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table systems (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references organisations(id) on delete cascade,
  name text not null,
  system_type text,
  description text,
  related_site_id uuid references utility_sites(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table experts (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references organisations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  name text not null,
  job_title text,
  department text,
  business_area_id uuid references business_areas(id) on delete set null,
  site_id uuid references utility_sites(id) on delete set null,
  region text,
  years_experience integer,
  certifications text[] not null default '{}',
  critical_responsibilities text,
  planned_departure_date date,
  backup_expert_ids uuid[] not null default '{}',
  interview_completion_rate numeric not null default 0,
  knowledge_records_created integer not null default 0,
  knowledge_records_validated integer not null default 0,
  contribution_score numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table expert_expertise_areas (
  id uuid primary key default gen_random_uuid(),
  expert_id uuid not null references experts(id) on delete cascade,
  area text not null,
  related_asset_id uuid references assets(id) on delete set null,
  related_system_id uuid references systems(id) on delete set null,
  created_at timestamptz not null default now()
);

create index idx_assets_org on assets(organisation_id);
create index idx_assets_site on assets(site_id);
create index idx_systems_org on systems(organisation_id);
create index idx_experts_org on experts(organisation_id);
create index idx_experts_departure on experts(planned_departure_date);
create index idx_expertise_expert on expert_expertise_areas(expert_id);
