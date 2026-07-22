"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { hasPermission } from "@/lib/domain/permissions";
import { retrieveRelevantRecords } from "@/lib/ai/retrieval";
import { answerQuestion } from "@/lib/ai/qa";
import type { ConfidenceLevel, ValidationStatus } from "@/lib/types/domain";

export interface AskSource {
  id: string;
  title: string;
  validationStatus: ValidationStatus;
  confidenceLevel: ConfidenceLevel;
  lastReviewed: string | null;
  expertName: string | null;
}

export interface AskResult {
  queryId: string;
  question: string;
  hasApprovedAnswer: boolean;
  answer: string | null;
  confidenceLevel: ConfidenceLevel | null;
  caveats: string | null;
  sources: AskSource[];
  suggestedExpert: { id: string; name: string } | null;
}

export interface AskState {
  error?: string;
  result?: AskResult;
}

export async function askQuestionAction(_prev: AskState, formData: FormData): Promise<AskState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasPermission(ctx.role, "ask_questions")) {
    return { error: "You do not have permission to ask questions." };
  }

  const question = String(formData.get("question") ?? "").trim();
  if (!question) return { error: "Enter a question." };

  const supabase = await createSupabaseServerClient();
  const records = await retrieveRelevantRecords(supabase, ctx.organisationId, question, 6);
  const answer = await answerQuestion({ question, records });

  const { data: query, error } = await supabase
    .from("qa_queries")
    .insert({
      organisation_id: ctx.organisationId,
      asked_by: ctx.userId,
      question,
      answer: answer.answer,
      confidence_level: answer.confidenceLevel,
      has_approved_answer: answer.hasApprovedAnswer,
      referenced_record_ids: answer.usedRecordIds,
    })
    .select("id")
    .single();
  if (error || !query) return { error: error?.message ?? "Could not save this question." };

  const usedRecords = answer.hasApprovedAnswer
    ? records.filter((r) => answer.usedRecordIds.includes(r.id))
    : records.slice(0, 3);

  const suggestedExpert =
    !answer.hasApprovedAnswer && records.length > 0 && records[0].expertName
      ? { id: records[0].source_expert_id, name: records[0].expertName }
      : null;

  return {
    result: {
      queryId: query.id,
      question,
      hasApprovedAnswer: answer.hasApprovedAnswer,
      answer: answer.answer,
      confidenceLevel: answer.confidenceLevel,
      caveats: answer.caveats,
      sources: usedRecords.map((r) => ({
        id: r.id,
        title: r.title,
        validationStatus: r.validation_status,
        confidenceLevel: r.confidence_level,
        lastReviewed: r.last_reviewed,
        expertName: r.expertName,
      })),
      suggestedExpert,
    },
  };
}

export async function routeToExpertAction(queryId: string, expertId: string): Promise<{ error?: string }> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasPermission(ctx.role, "request_expert_clarification")) {
    return { error: "You do not have permission to route this question." };
  }

  const supabase = await createSupabaseServerClient();
  await supabase
    .from("qa_queries")
    .update({ routed_to_expert_id: expertId })
    .eq("id", queryId)
    .eq("organisation_id", ctx.organisationId);

  revalidatePath("/ask");
  return {};
}
