import { z } from "zod";

export const utilityTypeSchema = z.enum([
  "water", "wastewater", "electricity", "gas", "district_heating", "multi_utility", "other_infrastructure",
]);
export const orgRoleSchema = z.enum(["org_admin", "knowledge_manager", "subject_matter_expert", "employee"]);
export const criticalityLevelSchema = z.enum(["low", "medium", "high", "critical"]);
export const impactLevelSchema = z.enum(["none", "low", "medium", "high"]);
export const frequencyLevelSchema = z.enum(["rare", "occasional", "frequent", "constant"]);
export const riskRatingSchema = z.enum(["low", "medium", "high", "critical"]);
export const programmeStatusSchema = z.enum(["draft", "active", "paused", "awaiting_review", "completed", "archived"]);
export const knowledgeTypeSchema = z.enum([
  "operational_insight", "decision_rule", "troubleshooting_guidance", "asset_history", "failure_warning_sign",
  "process_knowledge", "exception_to_procedure", "temporary_workaround", "risk", "dependency",
  "supplier_insight", "incident_lesson", "emergency_response_knowledge", "regulatory_knowledge",
  "relationship_knowledge", "other",
]);
export const validationStatusSchema = z.enum([
  "draft", "expert_approved", "peer_validated", "manager_approved", "superseded", "archived",
]);
export const sensitivityLevelSchema = z.enum(["standard", "internal", "restricted", "safety_sensitive"]);
export const confidenceLevelSchema = z.enum(["low", "medium", "high"]);
export const interviewStageSchema = z.enum([
  "responsibilities", "critical_assets", "normal_conditions", "abnormal_conditions", "difficult_decisions",
  "failures_incidents", "warning_signs", "exceptions", "dependencies", "contractor_knowledge",
  "undocumented_practices", "replacement_knowledge", "related_experts", "gaps", "final_review",
]);

export const KNOWLEDGE_TYPE_LABELS: Record<string, string> = {
  operational_insight: "Operational insight",
  decision_rule: "Decision rule",
  troubleshooting_guidance: "Troubleshooting guidance",
  asset_history: "Asset history",
  failure_warning_sign: "Failure warning sign",
  process_knowledge: "Process knowledge",
  exception_to_procedure: "Exception to procedure",
  temporary_workaround: "Temporary workaround",
  risk: "Risk",
  dependency: "Dependency",
  supplier_insight: "Supplier insight",
  incident_lesson: "Incident lesson",
  emergency_response_knowledge: "Emergency response knowledge",
  regulatory_knowledge: "Regulatory knowledge",
  relationship_knowledge: "Relationship knowledge",
  other: "Other",
};

export const INTERVIEW_STAGE_LABELS: Record<string, string> = {
  responsibilities: "Responsibilities",
  critical_assets: "Critical sites, assets & systems",
  normal_conditions: "Normal operating conditions",
  abnormal_conditions: "Abnormal conditions",
  difficult_decisions: "Difficult decisions",
  failures_incidents: "Previous failures & incidents",
  warning_signs: "Early warning signs",
  exceptions: "Exceptions to procedures",
  dependencies: "Dependencies",
  contractor_knowledge: "Contractor & supplier knowledge",
  undocumented_practices: "Undocumented practices",
  replacement_knowledge: "What a replacement must know",
  related_experts: "Related experts",
  gaps: "Gaps requiring follow-up",
  final_review: "Final review",
};

export const INTERVIEW_STAGE_ORDER = Object.keys(INTERVIEW_STAGE_LABELS) as (keyof typeof INTERVIEW_STAGE_LABELS)[];
