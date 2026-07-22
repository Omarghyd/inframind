-- InfraMind: embeddings for retrieval, contribution events, audit log, Q&A history

create table knowledge_embeddings (
  id uuid primary key default gen_random_uuid(),
  knowledge_record_id uuid not null references knowledge_records(id) on delete cascade,
  organisation_id uuid not null references organisations(id) on delete cascade,
  content text not null,
  embedding vector(1024),
  created_at timestamptz not null default now()
);

create table contribution_events (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references organisations(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  event_type text not null check (event_type in (
    'interview_completed', 'record_expert_approved', 'record_peer_validated', 'critical_gap_resolved',
    'helpful_feedback_received', 'record_referenced_in_answer', 'knowledge_updated_before_outdated'
  )),
  points numeric not null,
  related_record_id uuid references knowledge_records(id) on delete set null,
  related_interview_id uuid references interview_sessions(id) on delete set null,
  notes text,
  created_at timestamptz not null default now()
);

create table activity_logs (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references organisations(id) on delete cascade,
  user_id uuid references auth.users(id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table qa_queries (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references organisations(id) on delete cascade,
  asked_by uuid not null references auth.users(id),
  question text not null,
  answer text,
  confidence_level text check (confidence_level in ('low', 'medium', 'high')),
  has_approved_answer boolean not null default false,
  referenced_record_ids uuid[] not null default '{}',
  routed_to_expert_id uuid references experts(id) on delete set null,
  created_at timestamptz not null default now()
);

create index idx_embeddings_org on knowledge_embeddings(organisation_id);
create index idx_embeddings_record on knowledge_embeddings(knowledge_record_id);
create index idx_embeddings_vector on knowledge_embeddings using ivfflat (embedding vector_cosine_ops) with (lists = 100);
create index idx_contrib_org on contribution_events(organisation_id);
create index idx_contrib_user on contribution_events(user_id);
create index idx_activity_org on activity_logs(organisation_id);
create index idx_activity_created on activity_logs(created_at desc);
create index idx_qa_org on qa_queries(organisation_id);
