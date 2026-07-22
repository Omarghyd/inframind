import { z } from "zod";
import {
  criticalityLevelSchema,
  frequencyLevelSchema,
  impactLevelSchema,
  knowledgeTypeSchema,
  orgRoleSchema,
  programmeStatusSchema,
  sensitivityLevelSchema,
  utilityTypeSchema,
} from "./enums";

export const signUpSchema = z.object({
  fullName: z.string().min(2, "Enter your full name"),
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, "Password is required"),
});

export const createOrganisationSchema = z.object({
  name: z.string().min(2, "Organisation name is required"),
  utilityType: utilityTypeSchema,
  employeeCount: z.coerce.number().int().positive().optional(),
  operatingRegions: z.array(z.string()).default([]),
  regulatoryEnvironment: z.string().optional(),
});

export const inviteMemberSchema = z.object({
  email: z.string().email(),
  role: orgRoleSchema,
  businessAreaId: z.string().uuid().optional().nullable(),
});

export const businessAreaSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
});

export const utilitySiteSchema = z.object({
  name: z.string().min(2),
  siteType: z.string().optional(),
  businessAreaId: z.string().uuid().optional().nullable(),
  region: z.string().optional(),
  address: z.string().optional(),
});

export const assetSchema = z.object({
  name: z.string().min(2),
  siteId: z.string().uuid().optional().nullable(),
  assetClass: z.string().optional(),
  description: z.string().optional(),
  criticality: criticalityLevelSchema.optional(),
});

export const systemSchema = z.object({
  name: z.string().min(2),
  systemType: z.string().optional(),
  description: z.string().optional(),
  relatedSiteId: z.string().uuid().optional().nullable(),
});

export const expertSchema = z.object({
  name: z.string().min(2),
  jobTitle: z.string().optional(),
  department: z.string().optional(),
  businessAreaId: z.string().uuid().optional().nullable(),
  siteId: z.string().uuid().optional().nullable(),
  region: z.string().optional(),
  yearsExperience: z.coerce.number().int().min(0).optional(),
  certifications: z.array(z.string()).default([]),
  criticalResponsibilities: z.string().optional(),
  plannedDepartureDate: z.string().optional().nullable(),
  backupExpertIds: z.array(z.string().uuid()).default([]),
  expertiseAreas: z.array(z.string()).default([]),
});

export const knowledgeRiskSchema = z.object({
  knowledgeArea: z.string().min(2),
  description: z.string().optional(),
  businessAreaId: z.string().uuid().optional().nullable(),
  relatedSiteIds: z.array(z.string().uuid()).default([]),
  relatedAssetIds: z.array(z.string().uuid()).default([]),
  relatedSystemIds: z.array(z.string().uuid()).default([]),
  primaryExpertId: z.string().uuid().optional().nullable(),
  secondaryExpertIds: z.array(z.string().uuid()).default([]),
  operationalCriticality: criticalityLevelSchema,
  safetyImpact: impactLevelSchema,
  regulatoryImpact: impactLevelSchema,
  expertCount: z.coerce.number().int().min(0),
  captureProgress: z.coerce.number().min(0).max(100).default(0),
  expectedDepartureDate: z.string().optional().nullable(),
  frequencyOfUse: frequencyLevelSchema,
});

export const programmeSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  businessObjective: z.string().optional(),
  businessAreaId: z.string().uuid().optional().nullable(),
  siteId: z.string().uuid().optional().nullable(),
  region: z.string().optional(),
  relatedAssetIds: z.array(z.string().uuid()).default([]),
  relatedSystemIds: z.array(z.string().uuid()).default([]),
  knowledgeRiskId: z.string().uuid().optional().nullable(),
  expertIds: z.array(z.string().uuid()).default([]),
  topics: z.array(z.string()).default([]),
  startDate: z.string().optional().nullable(),
  targetCompletionDate: z.string().optional().nullable(),
  priority: criticalityLevelSchema.default("medium"),
  status: programmeStatusSchema.default("draft"),
});

export const knowledgeRecordEditSchema = z.object({
  title: z.string().min(2),
  shortSummary: z.string().min(2),
  detailedExplanation: z.string().min(2),
  knowledgeType: knowledgeTypeSchema,
  process: z.string().optional(),
  supplierContractor: z.string().optional(),
  operatingCondition: z.string().optional(),
  decisionLogic: z.string().optional(),
  warningSigns: z.string().optional(),
  risks: z.string().optional(),
  dependencies: z.string().optional(),
  exceptions: z.string().optional(),
  recommendedChecks: z.string().optional(),
  relatedIncidents: z.string().optional(),
  relatedProcedures: z.string().optional(),
  sensitivityLevel: sensitivityLevelSchema,
  assetIds: z.array(z.string().uuid()).default([]),
  siteIds: z.array(z.string().uuid()).default([]),
  systemIds: z.array(z.string().uuid()).default([]),
});

export const validationActionSchema = z.object({
  action: z.enum([
    "confirm", "correct", "add_context", "disagree", "mark_site_specific", "mark_outdated",
    "request_review", "link_evidence", "set_review_date",
  ]),
  comment: z.string().optional(),
  evidenceLink: z.string().url().optional(),
  reviewDate: z.string().optional(),
});

export const feedbackSchema = z.object({
  feedbackType: z.enum([
    "helpful", "needs_clarification", "possibly_outdated", "incorrect", "does_not_apply_to_site", "requires_expert_review",
  ]),
  comment: z.string().optional(),
});

export const askQuestionSchema = z.object({
  question: z.string().min(5, "Ask a more specific question"),
});
