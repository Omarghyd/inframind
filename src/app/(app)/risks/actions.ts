"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { hasPermission } from "@/lib/domain/permissions";
import { calculateKnowledgeRisk } from "@/lib/domain/risk-scoring";
import { knowledgeRiskSchema, programmeSchema } from "@/lib/validation/entities";

export interface ActionState {
  error?: string;
}

function parseListField(formData: FormData, key: string): string[] {
  return formData
    .getAll(key)
    .map((v) => String(v).trim())
    .filter(Boolean);
}

export async function createKnowledgeRiskAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasPermission(ctx.role, "identify_knowledge_risks")) {
    return { error: "You do not have permission to create knowledge risks." };
  }

  const parsed = knowledgeRiskSchema.safeParse({
    knowledgeArea: formData.get("knowledgeArea"),
    description: formData.get("description") || undefined,
    businessAreaId: formData.get("businessAreaId") || undefined,
    relatedSiteIds: parseListField(formData, "relatedSiteIds"),
    relatedAssetIds: parseListField(formData, "relatedAssetIds"),
    relatedSystemIds: parseListField(formData, "relatedSystemIds"),
    primaryExpertId: formData.get("primaryExpertId") || undefined,
    secondaryExpertIds: parseListField(formData, "secondaryExpertIds"),
    operationalCriticality: formData.get("operationalCriticality"),
    safetyImpact: formData.get("safetyImpact"),
    regulatoryImpact: formData.get("regulatoryImpact"),
    expertCount: formData.get("expertCount"),
    captureProgress: formData.get("captureProgress") || 0,
    expectedDepartureDate: formData.get("expectedDepartureDate") || undefined,
    frequencyOfUse: formData.get("frequencyOfUse"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const d = parsed.data;
  const { score, rating } = calculateKnowledgeRisk({
    operationalCriticality: d.operationalCriticality,
    safetyImpact: d.safetyImpact,
    regulatoryImpact: d.regulatoryImpact,
    expertCount: d.expertCount,
    captureProgress: d.captureProgress,
    validationStatus: "not_started",
    expectedDepartureDate: d.expectedDepartureDate ?? null,
    frequencyOfUse: d.frequencyOfUse,
  });

  const supabase = await createSupabaseServerClient();
  const { data: risk, error } = await supabase
    .from("knowledge_risks")
    .insert({
      organisation_id: ctx.organisationId,
      knowledge_area: d.knowledgeArea,
      description: d.description ?? null,
      business_area_id: d.businessAreaId ?? null,
      related_site_ids: d.relatedSiteIds,
      related_asset_ids: d.relatedAssetIds,
      related_system_ids: d.relatedSystemIds,
      primary_expert_id: d.primaryExpertId ?? null,
      secondary_expert_ids: d.secondaryExpertIds,
      operational_criticality: d.operationalCriticality,
      safety_impact: d.safetyImpact,
      regulatory_impact: d.regulatoryImpact,
      expert_count: d.expertCount,
      capture_progress: d.captureProgress,
      validation_status: "not_started",
      expected_departure_date: d.expectedDepartureDate || null,
      frequency_of_use: d.frequencyOfUse,
      overall_risk_rating: rating,
      risk_score: score,
      created_by: ctx.userId,
    })
    .select("id")
    .single();

  if (error || !risk) return { error: error?.message ?? "Could not create risk." };

  await supabase.from("activity_logs").insert({
    organisation_id: ctx.organisationId,
    user_id: ctx.userId,
    action: "knowledge_risk_created",
    entity_type: "knowledge_risk",
    entity_id: risk.id,
    metadata: { knowledge_area: d.knowledgeArea, rating },
  });

  revalidatePath("/risks");
  redirect(`/risks/${risk.id}`);
}

export async function startProgrammeFromRiskAction(riskId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasPermission(ctx.role, "create_programmes")) {
    return { error: "You do not have permission to create programmes." };
  }

  const supabase = await createSupabaseServerClient();
  const { data: risk } = await supabase.from("knowledge_risks").select("*").eq("id", riskId).single();
  if (!risk) return { error: "Knowledge risk not found." };

  const parsed = programmeSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    businessObjective: formData.get("businessObjective") || undefined,
    businessAreaId: risk.business_area_id ?? undefined,
    relatedAssetIds: risk.related_asset_ids ?? [],
    relatedSystemIds: risk.related_system_ids ?? [],
    knowledgeRiskId: riskId,
    expertIds: [risk.primary_expert_id, ...(risk.secondary_expert_ids ?? [])].filter(Boolean),
    startDate: formData.get("startDate") || undefined,
    targetCompletionDate: formData.get("targetCompletionDate") || undefined,
    priority: risk.operational_criticality,
    status: "draft",
  });

  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const d = parsed.data;

  const { data: programme, error } = await supabase
    .from("knowledge_programmes")
    .insert({
      organisation_id: ctx.organisationId,
      knowledge_risk_id: riskId,
      name: d.name,
      description: d.description ?? null,
      business_objective: d.businessObjective ?? null,
      business_area_id: d.businessAreaId ?? null,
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

  await supabase.from("activity_logs").insert({
    organisation_id: ctx.organisationId,
    user_id: ctx.userId,
    action: "programme_created_from_risk",
    entity_type: "knowledge_programme",
    entity_id: programme.id,
    metadata: { knowledge_risk_id: riskId },
  });

  revalidatePath("/risks");
  revalidatePath(`/risks/${riskId}`);
  redirect(`/programmes/${programme.id}`);
}
