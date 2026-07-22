"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { hasPermission } from "@/lib/domain/permissions";
import { CONTRIBUTION_POINTS } from "@/lib/domain/contribution-scoring";
import { indexKnowledgeRecord } from "@/lib/ai/embeddings";
import type { ValidationStatus } from "@/lib/types/domain";

export interface ActionState {
  error?: string;
}

async function logValidation(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  recordId: string,
  validatorId: string,
  validatorRole: string,
  action: string,
  extra?: { comment?: string | null; evidenceLink?: string | null; reviewDate?: string | null }
) {
  await supabase.from("knowledge_validations").insert({
    knowledge_record_id: recordId,
    validator_id: validatorId,
    validator_role: validatorRole,
    action,
    comment: extra?.comment ?? null,
    evidence_link: extra?.evidenceLink ?? null,
    review_date: extra?.reviewDate ?? null,
  });
}

async function awardContribution(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  organisationId: string,
  recordId: string,
  sourceExpertId: string,
  eventType: "record_expert_approved" | "record_peer_validated" | "helpful_feedback_received"
) {
  const { data: expert } = await supabase.from("experts").select("user_id").eq("id", sourceExpertId).single();
  if (!expert?.user_id) return;
  // contribution_events has no client insert policy — system-generated
  // writes must go through the service-role admin client.
  const admin = createSupabaseAdminClient();
  await admin.from("contribution_events").insert({
    organisation_id: organisationId,
    user_id: expert.user_id,
    event_type: eventType,
    points: CONTRIBUTION_POINTS[eventType],
    related_record_id: recordId,
  });
}

// Advances a record's validation status by one step. Subject-matter experts
// may only approve their own draft statements; knowledge managers/admins can
// progress a record through peer -> manager approval. Every transition is
// logged as a knowledge_validations row for a full audit trail.
export async function approveRecordAction(recordId: string): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx) return { error: "Not signed in." };

  const supabase = await createSupabaseServerClient();
  const { data: record } = await supabase
    .from("knowledge_records")
    .select("*")
    .eq("id", recordId)
    .eq("organisation_id", ctx.organisationId)
    .single();
  if (!record) return { error: "Knowledge record not found." };

  let nextStatus: ValidationStatus | null = null;
  let contributionEvent: "record_expert_approved" | "record_peer_validated" | null = null;

  if (hasPermission(ctx.role, "approve_knowledge_records")) {
    nextStatus = record.validation_status === "peer_validated" ? "manager_approved" : "peer_validated";
    contributionEvent = "record_peer_validated";
  } else if (hasPermission(ctx.role, "approve_own_statements") && record.validation_status === "draft") {
    nextStatus = "expert_approved";
    contributionEvent = "record_expert_approved";
  } else {
    return { error: "You do not have permission to approve this record in its current state." };
  }

  await supabase
    .from("knowledge_records")
    .update({ validation_status: nextStatus, last_reviewed: new Date().toISOString().slice(0, 10) })
    .eq("id", recordId);

  await logValidation(supabase, recordId, ctx.userId, ctx.role, "confirm");
  if (contributionEvent) {
    await awardContribution(supabase, ctx.organisationId, recordId, record.source_expert_id, contributionEvent);
  }

  revalidatePath(`/library/${recordId}`);
  revalidatePath("/library");
  return {};
}

// Content corrections always drop the record back to "draft" so a corrected
// statement is re-reviewed rather than silently inheriting its old approval.
export async function correctRecordAction(recordId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !(hasPermission(ctx.role, "edit_extracted_knowledge") || hasPermission(ctx.role, "approve_knowledge_records"))) {
    return { error: "You do not have permission to correct this record." };
  }

  const detailedExplanation = String(formData.get("detailedExplanation") ?? "").trim();
  const comment = String(formData.get("comment") ?? "").trim();
  if (!detailedExplanation) return { error: "Enter the corrected explanation." };

  const supabase = await createSupabaseServerClient();
  const { data: record } = await supabase
    .from("knowledge_records")
    .select("*")
    .eq("id", recordId)
    .eq("organisation_id", ctx.organisationId)
    .single();
  if (!record) return { error: "Knowledge record not found." };

  await supabase.from("knowledge_record_revisions").insert({
    knowledge_record_id: recordId,
    version: record.version,
    snapshot: record,
    changed_by: ctx.userId,
    change_reason: comment || "Correction",
  });

  await supabase
    .from("knowledge_records")
    .update({
      detailed_explanation: detailedExplanation,
      validation_status: "draft",
      version: record.version + 1,
    })
    .eq("id", recordId);

  await indexKnowledgeRecord({
    id: recordId,
    organisation_id: ctx.organisationId,
    title: record.title,
    short_summary: record.short_summary,
    detailed_explanation: detailedExplanation,
  });

  await logValidation(supabase, recordId, ctx.userId, ctx.role, "correct", { comment: comment || null });

  revalidatePath(`/library/${recordId}`);
  revalidatePath("/library");
  return {};
}

// Disagreements are preserved as an explicit, visible record rather than
// merged into the main text — reviewers can see both viewpoints and resolve
// the disagreement separately once it's investigated.
export async function disagreeAction(recordId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !(hasPermission(ctx.role, "edit_extracted_knowledge") || hasPermission(ctx.role, "approve_knowledge_records"))) {
    return { error: "You do not have permission to raise a disagreement." };
  }

  const viewpointB = String(formData.get("viewpointB") ?? "").trim();
  if (!viewpointB) return { error: "Describe your viewpoint before submitting." };

  const supabase = await createSupabaseServerClient();
  const { data: record } = await supabase
    .from("knowledge_records")
    .select("detailed_explanation, created_by")
    .eq("id", recordId)
    .eq("organisation_id", ctx.organisationId)
    .single();
  if (!record) return { error: "Knowledge record not found." };

  await supabase.from("knowledge_disagreements").insert({
    knowledge_record_id: recordId,
    raised_by: ctx.userId,
    viewpoint_a: record.detailed_explanation,
    viewpoint_a_author: record.created_by,
    viewpoint_b: viewpointB,
    viewpoint_b_author: ctx.userId,
    status: "open",
  });

  await logValidation(supabase, recordId, ctx.userId, ctx.role, "disagree", { comment: viewpointB });

  revalidatePath(`/library/${recordId}`);
  return {};
}

export async function resolveDisagreementAction(
  disagreementId: string,
  recordId: string,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasPermission(ctx.role, "approve_knowledge_records")) {
    return { error: "You do not have permission to resolve disagreements." };
  }

  const resolutionNotes = String(formData.get("resolutionNotes") ?? "").trim();
  if (!resolutionNotes) return { error: "Explain how this disagreement was resolved." };

  const supabase = await createSupabaseServerClient();
  await supabase
    .from("knowledge_disagreements")
    .update({ status: "resolved", resolution_notes: resolutionNotes })
    .eq("id", disagreementId);

  revalidatePath(`/library/${recordId}`);
  return {};
}

// Flags a record as due for a fresh review without silently changing its
// content or approval status — a human decides what happens next.
export async function markOutdatedAction(recordId: string): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasPermission(ctx.role, "approve_knowledge_records")) {
    return { error: "You do not have permission to flag this record for review." };
  }

  const supabase = await createSupabaseServerClient();
  const today = new Date().toISOString().slice(0, 10);
  await supabase.from("knowledge_records").update({ review_due_date: today }).eq("id", recordId);
  await logValidation(supabase, recordId, ctx.userId, ctx.role, "mark_outdated", { reviewDate: today });

  revalidatePath(`/library/${recordId}`);
  revalidatePath("/library");
  return {};
}

export async function submitFeedbackAction(recordId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasPermission(ctx.role, "submit_feedback")) {
    return { error: "You do not have permission to submit feedback." };
  }

  const feedbackType = String(formData.get("feedbackType") ?? "");
  const comment = String(formData.get("comment") ?? "").trim();
  if (!feedbackType) return { error: "Choose a feedback type." };

  const supabase = await createSupabaseServerClient();
  await supabase.from("knowledge_feedback").insert({
    knowledge_record_id: recordId,
    submitted_by: ctx.userId,
    feedback_type: feedbackType,
    comment: comment || null,
  });

  if (feedbackType === "helpful") {
    const { data: record } = await supabase.from("knowledge_records").select("source_expert_id").eq("id", recordId).single();
    if (record) {
      await awardContribution(supabase, ctx.organisationId, recordId, record.source_expert_id, "helpful_feedback_received");
    }
  }

  revalidatePath(`/library/${recordId}`);
  return {};
}
