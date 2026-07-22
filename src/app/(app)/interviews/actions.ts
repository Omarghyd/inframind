"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { hasPermission } from "@/lib/domain/permissions";
import { CONTRIBUTION_POINTS } from "@/lib/domain/contribution-scoring";
import { generateNextQuestion, type TranscriptEntry } from "@/lib/ai/next-question";
import { summariseInterview } from "@/lib/ai/summarizer";
import { extractKnowledgeRecords } from "@/lib/ai/extractor";
import { indexKnowledgeRecord } from "@/lib/ai/embeddings";
import { INTERVIEW_STAGE_ORDER } from "@/lib/validation/enums";
import type { InterviewSession } from "@/lib/types/domain";

export interface ActionState {
  error?: string;
}

const CAN_RUN_INTERVIEW = ["complete_interviews", "review_interviews"] as const;

async function canOperateInterview(role: Parameters<typeof hasPermission>[0]) {
  return CAN_RUN_INTERVIEW.some((p) => hasPermission(role, p));
}

export async function createInterviewSessionAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !(hasPermission(ctx.role, "assign_experts") || hasPermission(ctx.role, "complete_interviews"))) {
    return { error: "You do not have permission to schedule an interview." };
  }

  const expertId = String(formData.get("expertId") ?? "");
  const programmeId = String(formData.get("programmeId") ?? "") || null;
  const topic = String(formData.get("topic") ?? "").trim();

  if (!expertId || !topic) return { error: "Choose an expert and enter a topic." };

  const supabase = await createSupabaseServerClient();
  const { data: session, error } = await supabase
    .from("interview_sessions")
    .insert({
      organisation_id: ctx.organisationId,
      programme_id: programmeId,
      expert_id: expertId,
      topic,
      status: "not_started",
      current_stage: "responsibilities",
      completion_percentage: 0,
      created_by: ctx.userId,
    })
    .select("id")
    .single();

  if (error || !session) return { error: error?.message ?? "Could not schedule interview." };

  await supabase.from("activity_logs").insert({
    organisation_id: ctx.organisationId,
    user_id: ctx.userId,
    action: "interview_scheduled",
    entity_type: "interview_session",
    entity_id: session.id,
    metadata: { topic },
  });

  if (programmeId) revalidatePath(`/programmes/${programmeId}`);
  redirect(`/interviews/${session.id}`);
}

async function loadTranscript(sessionId: string): Promise<TranscriptEntry[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("interview_messages")
    .select("role, content")
    .eq("interview_session_id", sessionId)
    .order("created_at", { ascending: true });
  return (data ?? []) as TranscriptEntry[];
}

async function runNextQuestion(session: InterviewSession, transcript: TranscriptEntry[]): Promise<ActionState & { completed?: boolean }> {
  const supabase = await createSupabaseServerClient();
  const { data: expert } = await supabase.from("experts").select("name, job_title").eq("id", session.expert_id).single();
  if (!expert) return { error: "Expert not found." };

  const result = await generateNextQuestion({
    expertName: expert.name,
    expertJobTitle: expert.job_title,
    topic: session.topic,
    currentStage: session.current_stage,
    transcript,
  });

  if (!result) {
    return { error: "The interview assistant could not generate the next question. Please try again." };
  }

  if (result.isInterviewComplete) {
    await completeInterview(session, transcript);
    return { completed: true };
  }

  await supabase.from("interview_messages").insert({
    interview_session_id: session.id,
    role: "ai",
    content: result.question,
    stage: result.stage,
  });

  const stageIndex = INTERVIEW_STAGE_ORDER.indexOf(result.stage);
  const completionPercentage = Math.round((stageIndex / (INTERVIEW_STAGE_ORDER.length - 1)) * 100);

  await supabase
    .from("interview_sessions")
    .update({ current_stage: result.stage, completion_percentage: completionPercentage })
    .eq("id", session.id);

  revalidatePath(`/interviews/${session.id}`);
  return {};
}

async function completeInterview(session: InterviewSession, transcript: TranscriptEntry[]) {
  const supabase = await createSupabaseServerClient();
  const { data: expert } = await supabase.from("experts").select("name, user_id").eq("id", session.expert_id).single();

  await supabase
    .from("interview_sessions")
    .update({ status: "awaiting_expert_review", ended_at: new Date().toISOString(), completion_percentage: 100 })
    .eq("id", session.id);

  const summary = expert
    ? await summariseInterview({ expertName: expert.name, topic: session.topic, transcript })
    : null;

  if (summary) {
    await supabase.from("interview_summaries").insert({
      interview_session_id: session.id,
      summary: summary.summary,
      key_points: summary.keyPoints,
      follow_up_topics: summary.followUpTopics,
      related_experts: summary.relatedExperts,
    });
    await supabase.from("interview_sessions").update({ follow_up_topics: summary.followUpTopics }).eq("id", session.id);
  }

  const extraction = expert
    ? await extractKnowledgeRecords({ expertName: expert.name, topic: session.topic, transcript })
    : null;

  if (extraction) {
    let businessAreaId: string | null = null;
    if (session.programme_id) {
      const { data: programme } = await supabase
        .from("knowledge_programmes")
        .select("business_area_id")
        .eq("id", session.programme_id)
        .single();
      businessAreaId = programme?.business_area_id ?? null;
    }

    if (extraction.records.length > 0) {
      const { data: insertedRecords } = await supabase
        .from("knowledge_records")
        .insert(
          extraction.records.map((r) => ({
            organisation_id: session.organisation_id,
            title: r.title,
            short_summary: r.shortSummary,
            detailed_explanation: r.detailedExplanation,
            knowledge_type: r.knowledgeType,
            source_expert_id: session.expert_id,
            source_interview_id: session.id,
            programme_id: session.programme_id,
            business_area_id: businessAreaId,
            process: r.process,
            supplier_contractor: r.supplierContractor,
            operating_condition: r.operatingCondition,
            decision_logic: r.decisionLogic,
            warning_signs: r.warningSigns,
            risks: r.risks,
            dependencies: r.dependencies,
            exceptions: r.exceptions,
            recommended_checks: r.recommendedChecks,
            related_incidents: r.relatedIncidents,
            related_procedures: r.relatedProcedures,
            confidence_level: r.confidenceLevel,
            validation_status: "draft",
            sensitivity_level: r.sensitivityLevel,
            created_by: session.created_by,
          }))
        )
        .select("id, title, short_summary, detailed_explanation");

      await Promise.all(
        (insertedRecords ?? []).map((r) =>
          indexKnowledgeRecord({
            id: r.id,
            organisation_id: session.organisation_id,
            title: r.title,
            short_summary: r.short_summary,
            detailed_explanation: r.detailed_explanation,
          })
        )
      );
    }

    if (extraction.gaps.length > 0 && session.programme_id) {
      const { count: existingTopicCount } = await supabase
        .from("knowledge_topics")
        .select("id", { count: "exact", head: true })
        .eq("programme_id", session.programme_id);

      await supabase.from("knowledge_topics").insert(
        extraction.gaps.map((gap, i) => ({
          programme_id: session.programme_id,
          title: gap,
          status: "gap_identified" as const,
          sequence_order: (existingTopicCount ?? 0) + i,
        }))
      );
    }
  }

  await supabase.from("activity_logs").insert({
    organisation_id: session.organisation_id,
    user_id: session.created_by,
    action: "interview_completed",
    entity_type: "interview_session",
    entity_id: session.id,
    metadata: { topic: session.topic, recordsExtracted: extraction?.records.length ?? 0 },
  });

  if (expert?.user_id) {
    // contribution_events has no client insert policy — system-generated
    // writes must go through the service-role admin client.
    const admin = createSupabaseAdminClient();
    await admin.from("contribution_events").insert({
      organisation_id: session.organisation_id,
      user_id: expert.user_id,
      event_type: "interview_completed",
      points: CONTRIBUTION_POINTS.interview_completed,
      related_interview_id: session.id,
    });
  }

  const { count: totalSessions } = await supabase
    .from("interview_sessions")
    .select("id", { count: "exact", head: true })
    .eq("expert_id", session.expert_id);
  const { count: completedSessions } = await supabase
    .from("interview_sessions")
    .select("id", { count: "exact", head: true })
    .eq("expert_id", session.expert_id)
    .in("status", ["awaiting_expert_review", "awaiting_manager_review", "completed"]);

  if (totalSessions && totalSessions > 0) {
    await supabase
      .from("experts")
      .update({ interview_completion_rate: Math.round(((completedSessions ?? 0) / totalSessions) * 100) })
      .eq("id", session.expert_id);
  }

  revalidatePath(`/interviews/${session.id}`);
  revalidatePath("/experts");
  revalidatePath("/library");
  if (session.programme_id) revalidatePath(`/programmes/${session.programme_id}`);
}

export async function beginInterviewAction(sessionId: string): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !(await canOperateInterview(ctx.role))) return { error: "You do not have permission to run this interview." };

  const supabase = await createSupabaseServerClient();
  const { data: session } = await supabase
    .from("interview_sessions")
    .select("*")
    .eq("id", sessionId)
    .eq("organisation_id", ctx.organisationId)
    .single();
  if (!session) return { error: "Interview not found." };

  await supabase
    .from("interview_sessions")
    .update({ status: "in_progress", started_at: new Date().toISOString() })
    .eq("id", sessionId);

  const result = await runNextQuestion(session as InterviewSession, []);
  revalidatePath(`/interviews/${sessionId}`);
  return result;
}

export async function submitAnswerAction(
  sessionId: string,
  content: string,
  opts: { isUncertain?: boolean; isFlaggedSensitive?: boolean }
): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !(await canOperateInterview(ctx.role))) return { error: "You do not have permission to run this interview." };
  if (!content.trim()) return { error: "Enter an answer before continuing." };

  const supabase = await createSupabaseServerClient();
  const { data: session } = await supabase
    .from("interview_sessions")
    .select("*")
    .eq("id", sessionId)
    .eq("organisation_id", ctx.organisationId)
    .single();
  if (!session || session.status !== "in_progress") return { error: "This interview is not currently in progress." };

  await supabase.from("interview_messages").insert({
    interview_session_id: sessionId,
    role: "expert",
    content: content.trim(),
    stage: session.current_stage,
    is_uncertain: opts.isUncertain ?? false,
    is_flagged_sensitive: opts.isFlaggedSensitive ?? false,
  });

  if (opts.isFlaggedSensitive) {
    const flags = new Set([...(session.sensitivity_flags ?? []), session.current_stage as string]);
    await supabase.from("interview_sessions").update({ sensitivity_flags: [...flags] }).eq("id", sessionId);
  }

  const transcript = await loadTranscript(sessionId);
  const result = await runNextQuestion(session as InterviewSession, transcript);
  revalidatePath(`/interviews/${sessionId}`);
  return result;
}

export async function retryNextQuestionAction(sessionId: string): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !(await canOperateInterview(ctx.role))) return { error: "You do not have permission to run this interview." };

  const supabase = await createSupabaseServerClient();
  const { data: session } = await supabase
    .from("interview_sessions")
    .select("*")
    .eq("id", sessionId)
    .eq("organisation_id", ctx.organisationId)
    .single();
  if (!session) return { error: "Interview not found." };

  const transcript = await loadTranscript(sessionId);
  const result = await runNextQuestion(session as InterviewSession, transcript);
  revalidatePath(`/interviews/${sessionId}`);
  return result;
}

export async function pauseInterviewAction(sessionId: string): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !(await canOperateInterview(ctx.role))) return { error: "You do not have permission to run this interview." };

  const supabase = await createSupabaseServerClient();
  await supabase.from("interview_sessions").update({ status: "paused" }).eq("id", sessionId).eq("organisation_id", ctx.organisationId);
  revalidatePath(`/interviews/${sessionId}`);
  return {};
}

export async function resumeInterviewAction(sessionId: string): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !(await canOperateInterview(ctx.role))) return { error: "You do not have permission to run this interview." };

  const supabase = await createSupabaseServerClient();
  await supabase.from("interview_sessions").update({ status: "in_progress" }).eq("id", sessionId).eq("organisation_id", ctx.organisationId);
  revalidatePath(`/interviews/${sessionId}`);
  return {};
}

export async function correctAnswerAction(
  sessionId: string,
  messageId: string,
  newContent: string
): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasPermission(ctx.role, "review_own_transcripts")) {
    return { error: "You do not have permission to correct this transcript." };
  }
  if (!newContent.trim()) return { error: "Enter the corrected answer." };

  const supabase = await createSupabaseServerClient();
  const { data: message } = await supabase
    .from("interview_messages")
    .select("*")
    .eq("id", messageId)
    .eq("interview_session_id", sessionId)
    .single();
  if (!message || message.role !== "expert") return { error: "Only expert answers can be corrected." };

  await supabase
    .from("interview_messages")
    .update({ content: newContent.trim(), corrected_from: message.corrected_from ?? message.content })
    .eq("id", messageId);

  revalidatePath(`/interviews/${sessionId}`);
  return {};
}

export async function flagSensitiveAction(sessionId: string, messageId: string): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasPermission(ctx.role, "flag_sensitive_information")) {
    return { error: "You do not have permission to flag sensitive information." };
  }

  const supabase = await createSupabaseServerClient();
  const { data: message } = await supabase
    .from("interview_messages")
    .select("is_flagged_sensitive, stage")
    .eq("id", messageId)
    .single();
  if (!message) return { error: "Message not found." };

  await supabase
    .from("interview_messages")
    .update({ is_flagged_sensitive: !message.is_flagged_sensitive })
    .eq("id", messageId);

  revalidatePath(`/interviews/${sessionId}`);
  return {};
}
