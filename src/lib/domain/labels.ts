import type { CriticalityLevel, FeedbackType, FrequencyLevel, ImpactLevel, UtilityType, ValidationStatus, SensitivityLevel, ProgrammeStatus } from "@/lib/types/domain";

export const UTILITY_TYPE_LABELS: Record<UtilityType, string> = {
  water: "Water",
  wastewater: "Wastewater",
  electricity: "Electricity",
  gas: "Gas",
  district_heating: "District heating",
  multi_utility: "Multi-utility",
  other_infrastructure: "Other infrastructure",
};

export const CRITICALITY_LABELS: Record<CriticalityLevel, string> = {
  low: "Low", medium: "Medium", high: "High", critical: "Critical",
};

export const IMPACT_LABELS: Record<ImpactLevel, string> = {
  none: "None", low: "Low", medium: "Medium", high: "High",
};

export const FREQUENCY_LABELS: Record<FrequencyLevel, string> = {
  rare: "Rare", occasional: "Occasional", frequent: "Frequent", constant: "Constant",
};

export const VALIDATION_STATUS_LABELS: Record<ValidationStatus, string> = {
  draft: "Draft",
  expert_approved: "Expert approved",
  peer_validated: "Peer validated",
  manager_approved: "Manager approved",
  superseded: "Superseded",
  archived: "Archived",
};

export const SENSITIVITY_LABELS: Record<SensitivityLevel, string> = {
  standard: "Standard",
  internal: "Internal",
  restricted: "Restricted",
  safety_sensitive: "Safety sensitive",
};

export const PROGRAMME_STATUS_LABELS: Record<ProgrammeStatus, string> = {
  draft: "Draft",
  active: "Active",
  paused: "Paused",
  awaiting_review: "Awaiting review",
  completed: "Completed",
  archived: "Archived",
};

// Capture/validation progress of a knowledge risk itself (has this risk's
// knowledge been captured and validated yet?) — distinct from the
// per-record ValidationStatus used on individual knowledge_records.
export const RISK_CAPTURE_STATUS_LABELS: Record<"not_started" | "in_progress" | "partially_validated" | "validated", string> = {
  not_started: "Not started",
  in_progress: "In progress",
  partially_validated: "Partially validated",
  validated: "Validated",
};

export const FEEDBACK_TYPE_LABELS: Record<FeedbackType, string> = {
  helpful: "Helpful",
  needs_clarification: "Needs clarification",
  possibly_outdated: "Possibly outdated",
  incorrect: "Incorrect",
  does_not_apply_to_site: "Doesn't apply to my site",
  requires_expert_review: "Requires expert review",
};
