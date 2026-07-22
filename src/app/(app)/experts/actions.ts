"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { hasPermission } from "@/lib/domain/permissions";
import { expertSchema } from "@/lib/validation/entities";

export interface ActionState {
  error?: string;
}

function parseListField(formData: FormData, key: string): string[] {
  return formData
    .getAll(key)
    .map((v) => String(v).trim())
    .filter(Boolean);
}

export async function createExpertAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasPermission(ctx.role, "assign_experts")) {
    return { error: "You do not have permission to add experts." };
  }

  const parsed = expertSchema.safeParse({
    name: formData.get("name"),
    jobTitle: formData.get("jobTitle") || undefined,
    department: formData.get("department") || undefined,
    businessAreaId: formData.get("businessAreaId") || undefined,
    siteId: formData.get("siteId") || undefined,
    region: formData.get("region") || undefined,
    yearsExperience: formData.get("yearsExperience") || undefined,
    certifications: parseListField(formData, "certifications"),
    criticalResponsibilities: formData.get("criticalResponsibilities") || undefined,
    plannedDepartureDate: formData.get("plannedDepartureDate") || undefined,
    backupExpertIds: parseListField(formData, "backupExpertIds"),
    expertiseAreas: parseListField(formData, "expertiseAreas"),
  });

  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const d = parsed.data;

  const supabase = await createSupabaseServerClient();
  const { data: expert, error } = await supabase
    .from("experts")
    .insert({
      organisation_id: ctx.organisationId,
      name: d.name,
      job_title: d.jobTitle ?? null,
      department: d.department ?? null,
      business_area_id: d.businessAreaId ?? null,
      site_id: d.siteId ?? null,
      region: d.region ?? null,
      years_experience: d.yearsExperience ?? null,
      certifications: d.certifications,
      critical_responsibilities: d.criticalResponsibilities ?? null,
      planned_departure_date: d.plannedDepartureDate || null,
      backup_expert_ids: d.backupExpertIds,
      created_by: ctx.userId,
    })
    .select("id")
    .single();

  if (error || !expert) return { error: error?.message ?? "Could not create expert." };

  if (d.expertiseAreas.length > 0) {
    await supabase.from("expert_expertise_areas").insert(
      d.expertiseAreas.map((area) => ({ expert_id: expert.id, area }))
    );
  }

  await supabase.from("activity_logs").insert({
    organisation_id: ctx.organisationId,
    user_id: ctx.userId,
    action: "expert_added",
    entity_type: "expert",
    entity_id: expert.id,
    metadata: { name: d.name },
  });

  revalidatePath("/experts");
  redirect(`/experts/${expert.id}`);
}
