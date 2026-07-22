import type { OrgRole } from "@/lib/types/domain";

export type Permission =
  | "manage_organisation"
  | "manage_users"
  | "invite_employees"
  | "configure_business_areas"
  | "view_org_reporting"
  | "identify_knowledge_risks"
  | "create_programmes"
  | "assign_experts"
  | "review_interviews"
  | "approve_knowledge_records"
  | "monitor_capture_progress"
  | "complete_interviews"
  | "review_own_transcripts"
  | "edit_extracted_knowledge"
  | "approve_own_statements"
  | "flag_sensitive_information"
  | "suggest_other_experts"
  | "search_knowledge"
  | "ask_questions"
  | "view_sources"
  | "submit_feedback"
  | "request_expert_clarification";

// Explicit allow-list per role. This is the single source of truth for
// server-side authorisation checks — UI-level hiding of controls is a
// convenience, not a security boundary; every mutating server action must
// call hasPermission() independently of what the client sent.
const ROLE_PERMISSIONS: Record<OrgRole, Permission[]> = {
  org_admin: [
    "manage_organisation",
    "manage_users",
    "invite_employees",
    "configure_business_areas",
    "view_org_reporting",
    "identify_knowledge_risks",
    "create_programmes",
    "assign_experts",
    "review_interviews",
    "approve_knowledge_records",
    "monitor_capture_progress",
    "search_knowledge",
    "ask_questions",
    "view_sources",
    "submit_feedback",
    "request_expert_clarification",
  ],
  knowledge_manager: [
    "identify_knowledge_risks",
    "create_programmes",
    "assign_experts",
    "review_interviews",
    "approve_knowledge_records",
    "monitor_capture_progress",
    "view_org_reporting",
    "search_knowledge",
    "ask_questions",
    "view_sources",
    "submit_feedback",
    "request_expert_clarification",
  ],
  subject_matter_expert: [
    "complete_interviews",
    "review_own_transcripts",
    "edit_extracted_knowledge",
    "approve_own_statements",
    "flag_sensitive_information",
    "suggest_other_experts",
    "search_knowledge",
    "ask_questions",
    "view_sources",
    "submit_feedback",
    "request_expert_clarification",
  ],
  employee: ["search_knowledge", "ask_questions", "view_sources", "submit_feedback", "request_expert_clarification"],
};

export function hasPermission(role: OrgRole | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function permissionsForRole(role: OrgRole): Permission[] {
  return ROLE_PERMISSIONS[role];
}

export const ROLE_LABELS: Record<OrgRole, string> = {
  org_admin: "Organisation Administrator",
  knowledge_manager: "Knowledge Manager",
  subject_matter_expert: "Subject-Matter Expert",
  employee: "Employee",
};
