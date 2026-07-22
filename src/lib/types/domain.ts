// Hand-written row types mirroring supabase/migrations/*.sql.
// Kept separate from generated Supabase types (which would require a live
// project to introspect) so the app is fully typed without a DB connection.

export type UtilityType =
  | "water" | "wastewater" | "electricity" | "gas" | "district_heating" | "multi_utility" | "other_infrastructure";

export type OrgRole = "org_admin" | "knowledge_manager" | "subject_matter_expert" | "employee";

export type CriticalityLevel = "low" | "medium" | "high" | "critical";
export type ImpactLevel = "none" | "low" | "medium" | "high";
export type FrequencyLevel = "rare" | "occasional" | "frequent" | "constant";
export type RiskRating = "low" | "medium" | "high" | "critical";

export type ProgrammeStatus = "draft" | "active" | "paused" | "awaiting_review" | "completed" | "archived";

export type InterviewStage =
  | "responsibilities" | "critical_assets" | "normal_conditions" | "abnormal_conditions" | "difficult_decisions"
  | "failures_incidents" | "warning_signs" | "exceptions" | "dependencies" | "contractor_knowledge"
  | "undocumented_practices" | "replacement_knowledge" | "related_experts" | "gaps" | "final_review";

export type InterviewStatus =
  | "not_started" | "in_progress" | "paused" | "awaiting_expert_review" | "awaiting_manager_review" | "completed";

export type KnowledgeType =
  | "operational_insight" | "decision_rule" | "troubleshooting_guidance" | "asset_history" | "failure_warning_sign"
  | "process_knowledge" | "exception_to_procedure" | "temporary_workaround" | "risk" | "dependency"
  | "supplier_insight" | "incident_lesson" | "emergency_response_knowledge" | "regulatory_knowledge"
  | "relationship_knowledge" | "other";

export type ValidationStatus = "draft" | "expert_approved" | "peer_validated" | "manager_approved" | "superseded" | "archived";
export type SensitivityLevel = "standard" | "internal" | "restricted" | "safety_sensitive";
export type ConfidenceLevel = "low" | "medium" | "high";

export type ValidationAction =
  | "confirm" | "correct" | "add_context" | "disagree" | "mark_site_specific" | "mark_outdated"
  | "request_review" | "link_evidence" | "set_review_date";

export type FeedbackType =
  | "helpful" | "needs_clarification" | "possibly_outdated" | "incorrect" | "does_not_apply_to_site" | "requires_expert_review";

export type ContributionEventType =
  | "interview_completed" | "record_expert_approved" | "record_peer_validated" | "critical_gap_resolved"
  | "helpful_feedback_received" | "record_referenced_in_answer" | "knowledge_updated_before_outdated";

export interface Organisation {
  id: string;
  name: string;
  utility_type: UtilityType;
  employee_count: number | null;
  operating_regions: string[];
  regulatory_environment: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  job_title: string | null;
  created_at: string;
  updated_at: string;
}

export interface BusinessArea {
  id: string;
  organisation_id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface OrganisationMember {
  id: string;
  organisation_id: string;
  user_id: string;
  role: OrgRole;
  business_area_id: string | null;
  status: "active" | "invited" | "suspended";
  created_at: string;
  updated_at: string;
}

export interface Invitation {
  id: string;
  organisation_id: string;
  email: string;
  role: OrgRole;
  business_area_id: string | null;
  token: string;
  status: "pending" | "accepted" | "expired" | "revoked";
  invited_by: string | null;
  expires_at: string;
  created_at: string;
}

export interface UtilitySite {
  id: string;
  organisation_id: string;
  name: string;
  site_type: string | null;
  business_area_id: string | null;
  region: string | null;
  address: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface Asset {
  id: string;
  organisation_id: string;
  site_id: string | null;
  name: string;
  asset_class: string | null;
  description: string | null;
  criticality: CriticalityLevel | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface UtilitySystem {
  id: string;
  organisation_id: string;
  name: string;
  system_type: string | null;
  description: string | null;
  related_site_id: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface Expert {
  id: string;
  organisation_id: string;
  user_id: string | null;
  name: string;
  job_title: string | null;
  department: string | null;
  business_area_id: string | null;
  site_id: string | null;
  region: string | null;
  years_experience: number | null;
  certifications: string[];
  critical_responsibilities: string | null;
  planned_departure_date: string | null;
  backup_expert_ids: string[];
  interview_completion_rate: number;
  knowledge_records_created: number;
  knowledge_records_validated: number;
  contribution_score: number;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface ExpertExpertiseArea {
  id: string;
  expert_id: string;
  area: string;
  related_asset_id: string | null;
  related_system_id: string | null;
  created_at: string;
}

export interface KnowledgeRisk {
  id: string;
  organisation_id: string;
  knowledge_area: string;
  description: string | null;
  business_area_id: string | null;
  related_site_ids: string[];
  related_asset_ids: string[];
  related_system_ids: string[];
  primary_expert_id: string | null;
  secondary_expert_ids: string[];
  operational_criticality: CriticalityLevel;
  safety_impact: ImpactLevel;
  regulatory_impact: ImpactLevel;
  expert_count: number;
  capture_progress: number;
  validation_status: "not_started" | "in_progress" | "partially_validated" | "validated";
  expected_departure_date: string | null;
  last_review_date: string | null;
  frequency_of_use: FrequencyLevel;
  overall_risk_rating: RiskRating;
  risk_score: number;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface KnowledgeProgramme {
  id: string;
  organisation_id: string;
  knowledge_risk_id: string | null;
  name: string;
  description: string | null;
  business_objective: string | null;
  business_area_id: string | null;
  site_id: string | null;
  region: string | null;
  related_asset_ids: string[];
  related_system_ids: string[];
  knowledge_manager_id: string | null;
  start_date: string | null;
  target_completion_date: string | null;
  priority: CriticalityLevel;
  status: ProgrammeStatus;
  progress: number;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface ProgrammeExpert {
  id: string;
  programme_id: string;
  expert_id: string;
  role_in_programme: string | null;
  created_at: string;
}

export interface KnowledgeTopic {
  id: string;
  programme_id: string;
  title: string;
  description: string | null;
  sequence_order: number;
  status: "not_started" | "in_progress" | "covered" | "gap_identified";
  created_at: string;
  updated_at: string;
}

export interface InterviewSession {
  id: string;
  organisation_id: string;
  programme_id: string | null;
  expert_id: string;
  topic_id: string | null;
  topic: string;
  status: InterviewStatus;
  current_stage: InterviewStage;
  started_at: string | null;
  ended_at: string | null;
  completion_percentage: number;
  follow_up_topics: string[];
  sensitivity_flags: string[];
  expert_approval_status: "pending" | "approved" | "changes_requested";
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface InterviewMessage {
  id: string;
  interview_session_id: string;
  role: "ai" | "expert";
  content: string;
  stage: InterviewStage | null;
  is_flagged_sensitive: boolean;
  is_uncertain: boolean;
  corrected_from: string | null;
  created_at: string;
}

export interface InterviewSummary {
  id: string;
  interview_session_id: string;
  summary: string;
  key_points: string[];
  follow_up_topics: string[];
  related_experts: string[];
  generated_at: string;
  expert_reviewed: boolean;
  expert_review_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface KnowledgeRecord {
  id: string;
  organisation_id: string;
  title: string;
  short_summary: string;
  detailed_explanation: string;
  knowledge_type: KnowledgeType;
  source_expert_id: string;
  source_interview_id: string | null;
  programme_id: string | null;
  business_area_id: string | null;
  process: string | null;
  supplier_contractor: string | null;
  operating_condition: string | null;
  decision_logic: string | null;
  warning_signs: string | null;
  risks: string | null;
  dependencies: string | null;
  exceptions: string | null;
  recommended_checks: string | null;
  related_incidents: string | null;
  related_procedures: string | null;
  confidence_level: ConfidenceLevel;
  validation_status: ValidationStatus;
  sensitivity_level: SensitivityLevel;
  date_captured: string;
  last_reviewed: string | null;
  review_due_date: string | null;
  version: number;
  superseded_by: string | null;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface KnowledgeValidation {
  id: string;
  knowledge_record_id: string;
  validator_id: string;
  validator_role: string;
  action: ValidationAction;
  comment: string | null;
  evidence_link: string | null;
  review_date: string | null;
  created_at: string;
}

export interface KnowledgeDisagreement {
  id: string;
  knowledge_record_id: string;
  raised_by: string;
  viewpoint_a: string;
  viewpoint_a_author: string | null;
  viewpoint_b: string;
  viewpoint_b_author: string | null;
  status: "open" | "resolved";
  resolution_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface KnowledgeFeedback {
  id: string;
  knowledge_record_id: string;
  submitted_by: string;
  feedback_type: FeedbackType;
  comment: string | null;
  created_at: string;
}

export interface ContributionEvent {
  id: string;
  organisation_id: string;
  user_id: string;
  event_type: ContributionEventType;
  points: number;
  related_record_id: string | null;
  related_interview_id: string | null;
  notes: string | null;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  organisation_id: string;
  user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface QaQuery {
  id: string;
  organisation_id: string;
  asked_by: string;
  question: string;
  answer: string | null;
  confidence_level: ConfidenceLevel | null;
  has_approved_answer: boolean;
  referenced_record_ids: string[];
  routed_to_expert_id: string | null;
  created_at: string;
}
