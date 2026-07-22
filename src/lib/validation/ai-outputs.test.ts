import { describe, expect, it } from "vitest";
import {
  extractedRecordSchema,
  gapDetectionOutputSchema,
  interviewSummaryOutputSchema,
  knowledgeExtractionOutputSchema,
  nextQuestionOutputSchema,
  qaAnswerOutputSchema,
} from "./ai-outputs";

describe("nextQuestionOutputSchema", () => {
  it("accepts a well-formed Claude response", () => {
    const result = nextQuestionOutputSchema.safeParse({
      question: "What assets do you consider most critical to your role?",
      stage: "critical_assets",
      moveToNextStage: false,
      isInterviewComplete: false,
    });
    expect(result.success).toBe(true);
  });

  it("rejects a stage outside the 15-stage interview enum", () => {
    const result = nextQuestionOutputSchema.safeParse({
      question: "What assets do you consider most critical to your role?",
      stage: "not_a_real_stage",
      moveToNextStage: false,
      isInterviewComplete: false,
    });
    expect(result.success).toBe(false);
  });

  it("rejects a question that is too short to be a real interview question", () => {
    const result = nextQuestionOutputSchema.safeParse({
      question: "Hi?",
      stage: "critical_assets",
      moveToNextStage: false,
      isInterviewComplete: false,
    });
    expect(result.success).toBe(false);
  });
});

describe("interviewSummaryOutputSchema", () => {
  it("defaults array fields to empty when Claude omits them", () => {
    const result = interviewSummaryOutputSchema.parse({ summary: "A concise interview summary." });
    expect(result.keyPoints).toEqual([]);
    expect(result.followUpTopics).toEqual([]);
    expect(result.relatedExperts).toEqual([]);
  });

  it("rejects a summary that is too short", () => {
    const result = interviewSummaryOutputSchema.safeParse({ summary: "Short" });
    expect(result.success).toBe(false);
  });
});

describe("extractedRecordSchema / knowledgeExtractionOutputSchema", () => {
  const validRecord = {
    title: "Chlorine dosing manual override",
    shortSummary: "Hold last known-good dose when the analyser reads erratically.",
    detailedExplanation: "When the online chlorine analyser jumps implausibly, hold the last known-good dose rather than reacting.",
    knowledgeType: "troubleshooting_guidance",
    confidenceLevel: "high",
    sensitivityLevel: "safety_sensitive",
  };

  it("fills nullable optional fields with null when absent", () => {
    const parsed = extractedRecordSchema.parse(validRecord);
    expect(parsed.process).toBeNull();
    expect(parsed.warningSigns).toBeNull();
    expect(parsed.relatedProcedures).toBeNull();
  });

  it("rejects an unrecognised knowledge type", () => {
    const result = extractedRecordSchema.safeParse({ ...validRecord, knowledgeType: "general_notes" });
    expect(result.success).toBe(false);
  });

  it("accepts a full extraction output with multiple records and gaps", () => {
    const result = knowledgeExtractionOutputSchema.safeParse({
      records: [validRecord, { ...validRecord, title: "Second record" }],
      gaps: ["Successor training plan not yet documented"],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.records).toHaveLength(2);
    }
  });

  it("defaults gaps to an empty array when Claude finds none", () => {
    const result = knowledgeExtractionOutputSchema.parse({ records: [validRecord] });
    expect(result.gaps).toEqual([]);
  });
});

describe("qaAnswerOutputSchema", () => {
  it("accepts a safe-fail 'no approved answer' shape", () => {
    const result = qaAnswerOutputSchema.parse({ hasApprovedAnswer: false });
    expect(result.answer).toBeNull();
    expect(result.confidenceLevel).toBeNull();
    expect(result.usedRecordIds).toEqual([]);
  });

  it("accepts a confident, sourced answer", () => {
    const result = qaAnswerOutputSchema.safeParse({
      hasApprovedAnswer: true,
      answer: "Hold the dose at the last known-good setpoint.",
      confidenceLevel: "high",
      usedRecordIds: ["11111111-1111-1111-1111-111111111111"],
      caveats: null,
    });
    expect(result.success).toBe(true);
  });
});

describe("gapDetectionOutputSchema", () => {
  it("accepts an empty gaps array when nothing new is found", () => {
    const result = gapDetectionOutputSchema.safeParse({ gaps: [] });
    expect(result.success).toBe(true);
  });

  it("rejects a gap entry missing its reason", () => {
    const result = gapDetectionOutputSchema.safeParse({ gaps: [{ topic: "Successor training" }] });
    expect(result.success).toBe(false);
  });
});
