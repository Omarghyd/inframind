-- InfraMind: organisations, membership, invitations, profiles, business areas, sites

create table organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  utility_type text not null check (utility_type in (
    'water', 'wastewater', 'electricity', 'gas', 'district_heating', 'multi_utility', 'other_infrastructure'
  )),
  employee_count integer,
  operating_regions text[] not null default '{}',
  regulatory_environment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  job_title text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table business_areas (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references organisations(id) on delete cascade,
  name text not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table organisation_members (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references organisations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('org_admin', 'knowledge_manager', 'subject_matter_expert', 'employee')),
  business_area_id uuid references business_areas(id) on delete set null,
  status text not null default 'active' check (status in ('active', 'invited', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organisation_id, user_id)
);

create table invitations (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references organisations(id) on delete cascade,
  email text not null,
  role text not null check (role in ('org_admin', 'knowledge_manager', 'subject_matter_expert', 'employee')),
  business_area_id uuid references business_areas(id) on delete set null,
  token text not null unique,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'expired', 'revoked')),
  invited_by uuid references auth.users(id),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table utility_sites (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references organisations(id) on delete cascade,
  name text not null,
  site_type text,
  business_area_id uuid references business_areas(id) on delete set null,
  region text,
  address text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create index idx_business_areas_org on business_areas(organisation_id);
create index idx_org_members_org on organisation_members(organisation_id);
create index idx_org_members_user on organisation_members(user_id);
create index idx_invitations_org on invitations(organisation_id);
create index idx_invitations_token on invitations(token);
create index idx_sites_org on utility_sites(organisation_id);
