-- InfraMind: interview sessions, messages, summaries

create table interview_sessions (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references organisations(id) on delete cascade,
  programme_id uuid references knowledge_programmes(id) on delete set null,
  expert_id uuid not null references experts(id) on delete cascade,
  topic_id uuid references knowledge_topics(id) on delete set null,
  topic text not null,
  status text not null default 'not_started' check (status in (
    'not_started', 'in_progress', 'paused', 'awaiting_expert_review', 'awaiting_manager_review', 'completed'
  )),
  current_stage text not null default 'responsibilities' check (current_stage in (
    'responsibilities', 'critical_assets', 'normal_conditions', 'abnormal_conditions', 'difficult_decisions',
    'failures_incidents', 'warning_signs', 'exceptions', 'dependencies', 'contractor_knowledge',
    'undocumented_practices', 'replacement_knowledge', 'related_experts', 'gaps', 'final_review'
  )),
  started_at timestamptz,
  ended_at timestamptz,
  completion_percentage numeric not null default 0 check (completion_percentage between 0 and 100),
  follow_up_topics text[] not null default '{}',
  sensitivity_flags text[] not null default '{}',
  expert_approval_status text not null default 'pending' check (expert_approval_status in ('pending', 'approved', 'changes_requested')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table interview_messages (
  id uuid primary key default gen_random_uuid(),
  interview_session_id uuid not null references interview_sessions(id) on delete cascade,
  role text not null check (role in ('ai', 'expert')),
  content text not null,
  stage text,
  is_flagged_sensitive boolean not null default false,
  is_uncertain boolean not null default false,
  corrected_from text,
  created_at timestamptz not null default now()
);

create table interview_summaries (
  id uuid primary key default gen_random_uuid(),
  interview_session_id uuid not null references interview_sessions(id) on delete cascade,
  summary text not null,
  key_points text[] not null default '{}',
  follow_up_topics text[] not null default '{}',
  related_experts text[] not null default '{}',
  generated_at timestamptz not null default now(),
  expert_reviewed boolean not null default false,
  expert_review_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_sessions_org on interview_sessions(organisation_id);
create index idx_sessions_programme on interview_sessions(programme_id);
create index idx_sessions_expert on interview_sessions(expert_id);
create index idx_messages_session on interview_messages(interview_session_id);
create index idx_summaries_session on interview_summaries(interview_session_id);
