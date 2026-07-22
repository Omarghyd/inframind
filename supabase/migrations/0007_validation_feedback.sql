-- InfraMind: validation, disagreements, feedback, version history

create table knowledge_validations (
  id uuid primary key default gen_random_uuid(),
  knowledge_record_id uuid not null references knowledge_records(id) on delete cascade,
  validator_id uuid not null references auth.users(id),
  validator_role text not null,
  action text not null check (action in (
    'confirm', 'correct', 'add_context', 'disagree', 'mark_site_specific', 'mark_outdated',
    'request_review', 'link_evidence', 'set_review_date'
  )),
  comment text,
  evidence_link text,
  review_date date,
  created_at timestamptz not null default now()
);

create table knowledge_disagreements (
  id uuid primary key default gen_random_uuid(),
  knowledge_record_id uuid not null references knowledge_records(id) on delete cascade,
  raised_by uuid not null references auth.users(id),
  viewpoint_a text not null,
  viewpoint_a_author uuid references auth.users(id),
  viewpoint_b text not null,
  viewpoint_b_author uuid references auth.users(id),
  status text not null default 'open' check (status in ('open', 'resolved')),
  resolution_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table knowledge_feedback (
  id uuid primary key default gen_random_uuid(),
  knowledge_record_id uuid not null references knowledge_records(id) on delete cascade,
  submitted_by uuid not null references auth.users(id),
  feedback_type text not null check (feedback_type in (
    'helpful', 'needs_clarification', 'possibly_outdated', 'incorrect', 'does_not_apply_to_site', 'requires_expert_review'
  )),
  comment text,
  created_at timestamptz not null default now()
);

create table knowledge_record_revisions (
  id uuid primary key default gen_random_uuid(),
  knowledge_record_id uuid not null references knowledge_records(id) on delete cascade,
  version integer not null,
  snapshot jsonb not null,
  changed_by uuid references auth.users(id),
  change_reason text,
  created_at timestamptz not null default now()
);

create index idx_validations_record on knowledge_validations(knowledge_record_id);
create index idx_disagreements_record on knowledge_disagreements(knowledge_record_id);
create index idx_feedback_record on knowledge_feedback(knowledge_record_id);
create index idx_revisions_record on knowledge_record_revisions(knowledge_record_id);
