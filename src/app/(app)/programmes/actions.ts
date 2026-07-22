"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { hasPermission } from "@/lib/domain/permissions";
import { programmeSchema } from "@/lib/validation/entities";
import { detectKnowledgeGaps } from "@/lib/ai/gap-detector";

export interface ActionState {
  error?: string;
}

export interface DetectGapsState extends ActionState {
  gapsFound?: number;
}

function parseListField(formData: FormData, key: string): string[] {
  return formData
    .getAll(key)
    .map((v) => String(v).trim())
    .filter(Boolean);
}

export async function createProgrammeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasPermission(ctx.role, "create_programmes")) {
    return { error: "You do not have permission to create programmes." };
  }

  const parsed = programmeSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    businessObjective: formData.get("businessObjective") || undefined,
    businessAreaId: formData.get("businessAreaId") || undefined,
    siteId: formData.get("siteId") || undefined,
    relatedAssetIds: parseListField(formData, "relatedAssetIds"),
    relatedSystemIds: parseListField(formData, "relatedSystemIds"),
    expertIds: parseListField(formData, "expertIds"),
    topics: parseListField(formData, "topics"),
    startDate: formData.get("startDate") || undefined,
    targetCompletionDate: formData.get("targetCompletionDate") || undefined,
    priority: formData.get("priority") || "medium",
    status: "draft",
  });

  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const d = parsed.data;

  const supabase = await createSupabaseServerClient();
  const { data: programme, error } = await supabase
    .from("knowledge_programmes")
    .insert({
      organisation_id: ctx.organisationId,
      name: d.name,
      description: d.description ?? null,
      business_objective: d.businessObjective ?? null,
      business_area_id: d.businessAreaId ?? null,
      site_id: d.siteId ?? null,
      related_asset_ids: d.relatedAssetIds,
      related_system_ids: d.relatedSystemIds,
      knowledge_manager_id: ctx.userId,
      start_date: d.startDate || null,
      target_completion_date: d.targetCompletionDate || null,
      priority: d.priority,
      status: "draft",
      progress: 0,
      created_by: ctx.userId,
    })
    .select("id")
    .single();

  if (error || !programme) return { error: error?.message ?? "Could not create programme." };

  if (d.expertIds.length > 0) {
    await supabase.from("programme_experts").insert(
      d.expertIds.map((expertId) => ({ programme_id: programme.id, expert_id: expertId }))
    );
  }

  if (d.topics.length > 0) {
    await supabase.from("knowledge_topics").insert(
      d.topics.map((title, i) => ({ programme_id: programme.id, title, sequence_order: i, status: "not_started" }))
    );
  }

  await supabase.from("activity_logs").insert({
    organisation_id: ctx.organisationId,
    user_id: ctx.userId,
    action: "programme_created",
    entity_type: "knowledge_programme",
    entity_id: programme.id,
    metadata: { name: d.name },
  });

  revalidatePath("/programmes");
  redirect(`/programmes/${programme.id}`);
}

export async function assignExpertToProgrammeAction(
  programmeId: string,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasPermission(ctx.role, "assign_experts")) {
    return { error: "You do not have permission to assign experts." };
  }

  const expertId = String(formData.get("expertId") ?? "");
  if (!expertId) return { error: "Select an expert." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("programme_experts").insert({ programme_id: programmeId, expert_id: expertId });
  if (error) return { error: error.message };

  await supabase.from("activity_logs").insert({
    organisation_id: ctx.organisationId,
    user_id: ctx.userId,
    action: "expert_assigned_to_programme",
    entity_type: "knowledge_programme",
    entity_id: programmeId,
    metadata: { expert_id: expertId },
  });

  revalidatePath(`/programmes/${programmeId}`);
  return {};
}

export async function addTopicAction(programmeId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasPermission(ctx.role, "create_programmes")) {
    return { error: "You do not have permission to edit this programme." };
  }

  const title = String(formData.get("title") ?? "").trim();
  if (!title) return { error: "Enter a topic." };

  const supabase = await createSupabaseServerClient();
  const { count } = await supabase
    .from("knowledge_topics")
    .select("id", { count: "exact", head: true })
    .eq("programme_id", programmeId);

  const { error } = await supabase
    .from("knowledge_topics")
    .insert({ programme_id: programmeId, title, sequence_order: count ?? 0, status: "not_started" });
  if (error) return { error: error.message };

  revalidatePath(`/programmes/${programmeId}`);
  return {};
}

export async function detectGapsAction(programmeId: string): Promise<DetectGapsState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasPermission(ctx.role, "identify_knowledge_risks")) {
    return { error: "You do not have permission to run gap detection." };
  }

  const supabase = await createSupabaseServerClient();
  const [{ data: programme }, { data: topics }] = await Promise.all([
    supabase.from("knowledge_programmes").select("name, description, business_objective").eq("id", programmeId).single(),
    supabase.from("knowledge_topics").select("title, status").eq("programme_id", programmeId),
  ]);
  if (!programme) return { error: "Programme not found." };

  const topicList = topics ?? [];
  const coveredTopics = topicList.filter((t) => t.status !== "gap_identified").map((t) => t.title);
  const existingGapTopics = topicList.filter((t) => t.status === "gap_identified").map((t) => t.title);

  const result = await detectKnowledgeGaps({
    programmeName: programme.name,
    scopeDescription: [programme.description, programme.business_objective].filter(Boolean).join(" — "),
    coveredTopics,
    existingGapTopics,
  });
  if (!result) return { error: "The gap detection assistant could not complete. Please try again." };

  const newGaps = result.gaps.filter((g) => !existingGapTopics.includes(g.topic));
  if (newGaps.length > 0) {
    const { count } = await supabase
      .from("knowledge_topics")
      .select("id", { count: "exact", head: true })
      .eq("programme_id", programmeId);

    await supabase.from("knowledge_topics").insert(
      newGaps.map((g, i) => ({
        programme_id: programmeId,
        title: g.topic,
        description: g.reason,
        status: "gap_identified" as const,
        sequence_order: (count ?? 0) + i,
      }))
    );
  }

  revalidatePath(`/programmes/${programmeId}`);
  return { gapsFound: newGaps.length };
}

export async function updateProgrammeStatusAction(
  programmeId: string,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasPermission(ctx.role, "create_programmes")) {
    return { error: "You do not have permission to update this programme." };
  }

  const status = String(formData.get("status") ?? "");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("knowledge_programmes").update({ status }).eq("id", programmeId);
  if (error) return { error: error.message };

  await supabase.from("activity_logs").insert({
    organisation_id: ctx.organisationId,
    user_id: ctx.userId,
    action: "programme_status_updated",
    entity_type: "knowledge_programme",
    entity_id: programmeId,
    metadata: { status },
  });

  revalidatePath(`/programmes/${programmeId}`);
  return {};
}
