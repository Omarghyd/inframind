-- InfraMind: structured knowledge records and their relations

create table knowledge_records (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references organisations(id) on delete cascade,
  title text not null,
  short_summary text not null,
  detailed_explanation text not null,
  knowledge_type text not null check (knowledge_type in (
    'operational_insight', 'decision_rule', 'troubleshooting_guidance', 'asset_history', 'failure_warning_sign',
    'process_knowledge', 'exception_to_procedure', 'temporary_workaround', 'risk', 'dependency',
    'supplier_insight', 'incident_lesson', 'emergency_response_knowledge', 'regulatory_knowledge',
    'relationship_knowledge', 'other'
  )),
  source_expert_id uuid not null references experts(id) on delete restrict,
  source_interview_id uuid references interview_sessions(id) on delete set null,
  programme_id uuid references knowledge_programmes(id) on delete set null,
  business_area_id uuid references business_areas(id) on delete set null,
  process text,
  supplier_contractor text,
  operating_condition text,
  decision_logic text,
  warning_signs text,
  risks text,
  dependencies text,
  exceptions text,
  recommended_checks text,
  related_incidents text,
  related_procedures text,
  confidence_level text not null default 'medium' check (confidence_level in ('low', 'medium', 'high')),
  validation_status text not null default 'draft' check (validation_status in (
    'draft', 'expert_approved', 'peer_validated', 'manager_approved', 'superseded', 'archived'
  )),
  sensitivity_level text not null default 'standard' check (sensitivity_level in (
    'standard', 'internal', 'restricted', 'safety_sensitive'
  )),
  date_captured timestamptz not null default now(),
  last_reviewed date,
  review_due_date date,
  version integer not null default 1,
  superseded_by uuid references knowledge_records(id) on delete set null,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table knowledge_record_assets (
  id uuid primary key default gen_random_uuid(),
  knowledge_record_id uuid not null references knowledge_records(id) on delete cascade,
  asset_id uuid not null references assets(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (knowledge_record_id, asset_id)
);

create table knowledge_record_sites (
  id uuid primary key default gen_random_uuid(),
  knowledge_record_id uuid not null references knowledge_records(id) on delete cascade,
  site_id uuid not null references utility_sites(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (knowledge_record_id, site_id)
);

create table knowledge_record_systems (
  id uuid primary key default gen_random_uuid(),
  knowledge_record_id uuid not null references knowledge_records(id) on delete cascade,
  system_id uuid not null references systems(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (knowledge_record_id, system_id)
);

create index idx_records_org on knowledge_records(organisation_id);
create index idx_records_status on knowledge_records(validation_status);
create index idx_records_type on knowledge_records(knowledge_type);
create index idx_records_expert on knowledge_records(source_expert_id);
create index idx_records_deleted on knowledge_records(is_deleted);
create index idx_record_assets_record on knowledge_record_assets(knowledge_record_id);
create index idx_record_sites_record on knowledge_record_sites(knowledge_record_id);
create index idx_record_systems_record on knowledge_record_systems(knowledge_record_id);
