-- InfraMind: row-level security. Every organisation-scoped table is isolated by
-- current_org_id(). Client access always uses the anon/authenticated role;
-- server-side AI services use the service_role key, which bypasses RLS by design
-- (Supabase default) and is never exposed to the browser.

alter table organisations enable row level security;
alter table user_profiles enable row level security;
alter table business_areas enable row level security;
alter table organisation_members enable row level security;
alter table invitations enable row level security;
alter table utility_sites enable row level security;
alter table assets enable row level security;
alter table systems enable row level security;
alter table experts enable row level security;
alter table expert_expertise_areas enable row level security;
alter table knowledge_risks enable row level security;
alter table knowledge_programmes enable row level security;
alter table programme_experts enable row level security;
alter table knowledge_topics enable row level security;
alter table interview_sessions enable row level security;
alter table interview_messages enable row level security;
alter table interview_summaries enable row level security;
alter table knowledge_records enable row level security;
alter table knowledge_record_assets enable row level security;
alter table knowledge_record_sites enable row level security;
alter table knowledge_record_systems enable row level security;
alter table knowledge_validations enable row level security;
alter table knowledge_disagreements enable row level security;
alter table knowledge_feedback enable row level security;
alter table knowledge_record_revisions enable row level security;
alter table knowledge_embeddings enable row level security;
alter table contribution_events enable row level security;
alter table activity_logs enable row level security;
alter table qa_queries enable row level security;

-- organisations
create policy org_select on organisations for select
  using (id = current_org_id());
create policy org_insert on organisations for insert
  with check (created_by = auth.uid());
create policy org_update on organisations for update
  using (id = current_org_id() and is_org_admin());

-- user_profiles
create policy profile_select on user_profiles for select
  using (
    id = auth.uid()
    or exists (
      select 1 from organisation_members om1
      join organisation_members om2 on om1.organisation_id = om2.organisation_id
      where om1.user_id = auth.uid() and om2.user_id = user_profiles.id
    )
  );
create policy profile_insert on user_profiles for insert
  with check (id = auth.uid());
create policy profile_update on user_profiles for update
  using (id = auth.uid());

-- business_areas
create policy business_areas_select on business_areas for select
  using (organisation_id = current_org_id());
create policy business_areas_write on business_areas for insert
  with check (organisation_id = current_org_id() and is_org_admin());
create policy business_areas_update on business_areas for update
  using (organisation_id = current_org_id() and is_org_admin());
create policy business_areas_delete on business_areas for delete
  using (organisation_id = current_org_id() and is_org_admin());

-- organisation_members
create policy members_select on organisation_members for select
  using (organisation_id = current_org_id());
create policy members_insert on organisation_members for insert
  with check (
    (organisation_id = current_org_id() and is_org_admin())
    or (
      user_id = auth.uid() and role = 'org_admin'
      and not exists (select 1 from organisation_members om where om.organisation_id = organisation_members.organisation_id)
    )
  );
create policy members_update on organisation_members for update
  using (organisation_id = current_org_id() and is_org_admin());
create policy members_delete on organisation_members for delete
  using (organisation_id = current_org_id() and is_org_admin());

-- invitations
create policy invitations_select on invitations for select
  using (organisation_id = current_org_id() and is_org_admin());
create policy invitations_insert on invitations for insert
  with check (organisation_id = current_org_id() and is_org_admin());
create policy invitations_update on invitations for update
  using (organisation_id = current_org_id() and is_org_admin());

-- utility_sites
create policy sites_select on utility_sites for select
  using (organisation_id = current_org_id());
create policy sites_insert on utility_sites for insert
  with check (organisation_id = current_org_id() and is_knowledge_manager_or_admin());
create policy sites_update on utility_sites for update
  using (organisation_id = current_org_id() and is_knowledge_manager_or_admin());
create policy sites_delete on utility_sites for delete
  using (organisation_id = current_org_id() and is_org_admin());

-- assets
create policy assets_select on assets for select
  using (organisation_id = current_org_id());
create policy assets_insert on assets for insert
  with check (organisation_id = current_org_id() and is_knowledge_manager_or_admin());
create policy assets_update on assets for update
  using (organisation_id = current_org_id() and is_knowledge_manager_or_admin());
create policy assets_delete on assets for delete
  using (organisation_id = current_org_id() and is_org_admin());

-- systems
create policy systems_select on systems for select
  using (organisation_id = current_org_id());
create policy systems_insert on systems for insert
  with check (organisation_id = current_org_id() and is_knowledge_manager_or_admin());
create policy systems_update on systems for update
  using (organisation_id = current_org_id() and is_knowledge_manager_or_admin());
create policy systems_delete on systems for delete
  using (organisation_id = current_org_id() and is_org_admin());

-- experts
create policy experts_select on experts for select
  using (organisation_id = current_org_id());
create policy experts_insert on experts for insert
  with check (organisation_id = current_org_id() and is_knowledge_manager_or_admin());
create policy experts_update on experts for update
  using (
    organisation_id = current_org_id()
    and (is_knowledge_manager_or_admin() or user_id = auth.uid())
  );
create policy experts_delete on experts for delete
  using (organisation_id = current_org_id() and is_org_admin());

-- expert_expertise_areas (scoped via parent expert's organisation)
create policy expertise_select on expert_expertise_areas for select
  using (exists (select 1 from experts e where e.id = expert_id and e.organisation_id = current_org_id()));
create policy expertise_write on expert_expertise_areas for insert
  with check (exists (select 1 from experts e where e.id = expert_id and e.organisation_id = current_org_id() and is_knowledge_manager_or_admin()));
create policy expertise_update on expert_expertise_areas for update
  using (exists (select 1 from experts e where e.id = expert_id and e.organisation_id = current_org_id() and is_knowledge_manager_or_admin()));
create policy expertise_delete on expert_expertise_areas for delete
  using (exists (select 1 from experts e where e.id = expert_id and e.organisation_id = current_org_id() and is_knowledge_manager_or_admin()));

-- knowledge_risks
create policy risks_select on knowledge_risks for select
  using (organisation_id = current_org_id());
create policy risks_insert on knowledge_risks for insert
  with check (organisation_id = current_org_id() and is_knowledge_manager_or_admin());
create policy risks_update on knowledge_risks for update
  using (organisation_id = current_org_id() and is_knowledge_manager_or_admin());
create policy risks_delete on knowledge_risks for delete
  using (organisation_id = current_org_id() and is_org_admin());

-- knowledge_programmes
create policy programmes_select on knowledge_programmes for select
  using (organisation_id = current_org_id());
create policy programmes_insert on knowledge_programmes for insert
  with check (organisation_id = current_org_id() and is_knowledge_manager_or_admin());
create policy programmes_update on knowledge_programmes for update
  using (organisation_id = current_org_id() and is_knowledge_manager_or_admin());
create policy programmes_delete on knowledge_programmes for delete
  using (organisation_id = current_org_id() and is_org_admin());

-- programme_experts
create policy programme_experts_select on programme_experts for select
  using (exists (select 1 from knowledge_programmes p where p.id = programme_id and p.organisation_id = current_org_id()));
create policy programme_experts_write on programme_experts for insert
  with check (exists (select 1 from knowledge_programmes p where p.id = programme_id and p.organisation_id = current_org_id() and is_knowledge_manager_or_admin()));
create policy programme_experts_delete on programme_experts for delete
  using (exists (select 1 from knowledge_programmes p where p.id = programme_id and p.organisation_id = current_org_id() and is_knowledge_manager_or_admin()));

-- knowledge_topics
create policy topics_select on knowledge_topics for select
  using (exists (select 1 from knowledge_programmes p where p.id = programme_id and p.organisation_id = current_org_id()));
create policy topics_write on knowledge_topics for insert
  with check (exists (select 1 from knowledge_programmes p where p.id = programme_id and p.organisation_id = current_org_id() and is_knowledge_manager_or_admin()));
create policy topics_update on knowledge_topics for update
  using (exists (select 1 from knowledge_programmes p where p.id = programme_id and p.organisation_id = current_org_id() and is_knowledge_manager_or_admin()));

-- interview_sessions: managers/admins see all; experts see their own linked sessions
create policy sessions_select on interview_sessions for select
  using (
    organisation_id = current_org_id()
    and (
      is_knowledge_manager_or_admin()
      or exists (select 1 from experts e where e.id = expert_id and e.user_id = auth.uid())
    )
  );
create policy sessions_insert on interview_sessions for insert
  with check (
    organisation_id = current_org_id()
    and (
      is_knowledge_manager_or_admin()
      or exists (select 1 from experts e where e.id = expert_id and e.user_id = auth.uid())
    )
  );
create policy sessions_update on interview_sessions for update
  using (
    organisation_id = current_org_id()
    and (
      is_knowledge_manager_or_admin()
      or exists (select 1 from experts e where e.id = expert_id and e.user_id = auth.uid())
    )
  );

-- interview_messages (scoped via session access)
create policy messages_select on interview_messages for select
  using (exists (
    select 1 from interview_sessions s where s.id = interview_session_id and s.organisation_id = current_org_id()
    and (is_knowledge_manager_or_admin() or exists (select 1 from experts e where e.id = s.expert_id and e.user_id = auth.uid()))
  ));
create policy messages_insert on interview_messages for insert
  with check (exists (
    select 1 from interview_sessions s where s.id = interview_session_id and s.organisation_id = current_org_id()
    and (is_knowledge_manager_or_admin() or exists (select 1 from experts e where e.id = s.expert_id and e.user_id = auth.uid()))
  ));
create policy messages_update on interview_messages for update
  using (exists (
    select 1 from interview_sessions s where s.id = interview_session_id and s.organisation_id = current_org_id()
    and (is_knowledge_manager_or_admin() or exists (select 1 from experts e where e.id = s.expert_id and e.user_id = auth.uid()))
  ));

-- interview_summaries
create policy summaries_select on interview_summaries for select
  using (exists (
    select 1 from interview_sessions s where s.id = interview_session_id and s.organisation_id = current_org_id()
    and (is_knowledge_manager_or_admin() or exists (select 1 from experts e where e.id = s.expert_id and e.user_id = auth.uid()))
  ));
create policy summaries_write on interview_summaries for insert
  with check (exists (
    select 1 from interview_sessions s where s.id = interview_session_id and s.organisation_id = current_org_id()
  ));
create policy summaries_update on interview_summaries for update
  using (exists (
    select 1 from interview_sessions s where s.id = interview_session_id and s.organisation_id = current_org_id()
    and (is_knowledge_manager_or_admin() or exists (select 1 from experts e where e.id = s.expert_id and e.user_id = auth.uid()))
  ));

-- knowledge_records: employees only see published, non-restricted, non-deleted records
create policy records_select on knowledge_records for select
  using (
    organisation_id = current_org_id()
    and not is_deleted
    and (
      current_org_role() in ('org_admin', 'knowledge_manager', 'subject_matter_expert')
      or (
        current_org_role() = 'employee'
        and validation_status in ('peer_validated', 'manager_approved')
        and sensitivity_level in ('standard', 'internal')
      )
    )
  );
create policy records_insert on knowledge_records for insert
  with check (organisation_id = current_org_id() and current_org_role() in ('org_admin', 'knowledge_manager', 'subject_matter_expert'));
create policy records_update on knowledge_records for update
  using (organisation_id = current_org_id() and current_org_role() in ('org_admin', 'knowledge_manager', 'subject_matter_expert'));

-- knowledge_record_assets/sites/systems (scoped via parent record visibility)
create policy record_assets_select on knowledge_record_assets for select
  using (exists (select 1 from knowledge_records r where r.id = knowledge_record_id and r.organisation_id = current_org_id()));
create policy record_assets_write on knowledge_record_assets for insert
  with check (exists (select 1 from knowledge_records r where r.id = knowledge_record_id and r.organisation_id = current_org_id() and current_org_role() in ('org_admin', 'knowledge_manager', 'subject_matter_expert')));
create policy record_sites_select on knowledge_record_sites for select
  using (exists (select 1 from knowledge_records r where r.id = knowledge_record_id and r.organisation_id = current_org_id()));
create policy record_sites_write on knowledge_record_sites for insert
  with check (exists (select 1 from knowledge_records r where r.id = knowledge_record_id and r.organisation_id = current_org_id() and current_org_role() in ('org_admin', 'knowledge_manager', 'subject_matter_expert')));
create policy record_systems_select on knowledge_record_systems for select
  using (exists (select 1 from knowledge_records r where r.id = knowledge_record_id and r.organisation_id = current_org_id()));
create policy record_systems_write on knowledge_record_systems for insert
  with check (exists (select 1 from knowledge_records r where r.id = knowledge_record_id and r.organisation_id = current_org_id() and current_org_role() in ('org_admin', 'knowledge_manager', 'subject_matter_expert')));

-- knowledge_validations
create policy validations_select on knowledge_validations for select
  using (exists (select 1 from knowledge_records r where r.id = knowledge_record_id and r.organisation_id = current_org_id()));
create policy validations_insert on knowledge_validations for insert
  with check (
    validator_id = auth.uid()
    and exists (select 1 from knowledge_records r where r.id = knowledge_record_id and r.organisation_id = current_org_id())
    and current_org_role() in ('org_admin', 'knowledge_manager', 'subject_matter_expert')
  );

-- knowledge_disagreements
create policy disagreements_select on knowledge_disagreements for select
  using (exists (select 1 from knowledge_records r where r.id = knowledge_record_id and r.organisation_id = current_org_id()));
create policy disagreements_insert on knowledge_disagreements for insert
  with check (
    raised_by = auth.uid()
    and exists (select 1 from knowledge_records r where r.id = knowledge_record_id and r.organisation_id = current_org_id())
    and current_org_role() in ('org_admin', 'knowledge_manager', 'subject_matter_expert')
  );
create policy disagreements_update on knowledge_disagreements for update
  using (exists (select 1 from knowledge_records r where r.id = knowledge_record_id and r.organisation_id = current_org_id() and is_knowledge_manager_or_admin()));

-- knowledge_feedback (all roles, including employees, can submit)
create policy feedback_select on knowledge_feedback for select
  using (exists (select 1 from knowledge_records r where r.id = knowledge_record_id and r.organisation_id = current_org_id()));
create policy feedback_insert on knowledge_feedback for insert
  with check (
    submitted_by = auth.uid()
    and exists (select 1 from knowledge_records r where r.id = knowledge_record_id and r.organisation_id = current_org_id())
  );

-- knowledge_record_revisions (audit trail, restricted to non-employee roles)
create policy revisions_select on knowledge_record_revisions for select
  using (exists (select 1 from knowledge_records r where r.id = knowledge_record_id and r.organisation_id = current_org_id() and is_knowledge_manager_or_admin()));

-- knowledge_embeddings: no client policies -> only service_role (bypasses RLS) can read/write

-- contribution_events
create policy contrib_select on contribution_events for select
  using (
    organisation_id = current_org_id()
    and (user_id = auth.uid() or is_knowledge_manager_or_admin())
  );

-- activity_logs (audit trail is manager/admin visibility)
create policy activity_select on activity_logs for select
  using (organisation_id = current_org_id() and is_knowledge_manager_or_admin());
create policy activity_insert on activity_logs for insert
  with check (organisation_id = current_org_id() and (user_id = auth.uid() or user_id is null));

-- qa_queries
create policy qa_select on qa_queries for select
  using (
    organisation_id = current_org_id()
    and (asked_by = auth.uid() or is_knowledge_manager_or_admin())
  );
create policy qa_insert on qa_queries for insert
  with check (organisation_id = current_org_id() and asked_by = auth.uid());
