import { z } from "zod";
import { confidenceLevelSchema, interviewStageSchema, knowledgeTypeSchema, sensitivityLevelSchema } from "./enums";

// Every schema here validates a Claude structured-JSON response before it
// touches the database. If validation fails, the calling service retries
// once with a corrective instruction, then logs and returns a safe fallback
// rather than persisting anything unvalidated (see lib/ai/claude-client.ts).

export const nextQuestionOutputSchema = z.object({
  question: z.string().min(5),
  stage: interviewStageSchema,
  moveToNextStage: z.boolean(),
  isInterviewComplete: z.boolean(),
});
export type NextQuestionOutput = z.infer<typeof nextQuestionOutputSchema>;

export const interviewSummaryOutputSchema = z.object({
  summary: z.string().min(10),
  keyPoints: z.array(z.string()).default([]),
  followUpTopics: z.array(z.string()).default([]),
  relatedExperts: z.array(z.string()).default([]),
});
export type InterviewSummaryOutput = z.infer<typeof interviewSummaryOutputSchema>;

export const extractedRecordSchema = z.object({
  title: z.string().min(3),
  shortSummary: z.string().min(3),
  detailedExplanation: z.string().min(10),
  knowledgeType: knowledgeTypeSchema,
  process: z.string().nullable().default(null),
  supplierContractor: z.string().nullable().default(null),
  operatingCondition: z.string().nullable().default(null),
  decisionLogic: z.string().nullable().default(null),
  warningSigns: z.string().nullable().default(null),
  risks: z.string().nullable().default(null),
  dependencies: z.string().nullable().default(null),
  exceptions: z.string().nullable().default(null),
  recommendedChecks: z.string().nullable().default(null),
  relatedIncidents: z.string().nullable().default(null),
  relatedProcedures: z.string().nullable().default(null),
  confidenceLevel: confidenceLevelSchema,
  sensitivityLevel: sensitivityLevelSchema,
});
export type ExtractedRecord = z.infer<typeof extractedRecordSchema>;

export const knowledgeExtractionOutputSchema = z.object({
  records: z.array(extractedRecordSchema),
  gaps: z.array(z.string()).default([]),
});
export type KnowledgeExtractionOutput = z.infer<typeof knowledgeExtractionOutputSchema>;

export const qaAnswerOutputSchema = z.object({
  hasApprovedAnswer: z.boolean(),
  answer: z.string().nullable().default(null),
  confidenceLevel: confidenceLevelSchema.nullable().default(null),
  usedRecordIds: z.array(z.string()).default([]),
  caveats: z.string().nullable().default(null),
});
export type QaAnswerOutput = z.infer<typeof qaAnswerOutputSchema>;

export const gapDetectionOutputSchema = z.object({
  gaps: z.array(
    z.object({
      topic: z.string(),
      reason: z.string(),
    })
  ),
});
export type GapDetectionOutput = z.infer<typeof gapDetectionOutputSchema>;
