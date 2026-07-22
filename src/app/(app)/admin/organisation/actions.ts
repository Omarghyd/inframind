"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { hasPermission } from "@/lib/domain/permissions";
import { businessAreaSchema, createOrganisationSchema } from "@/lib/validation/entities";

export interface ActionState {
  error?: string;
  success?: boolean;
}

export async function updateOrganisationAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasPermission(ctx.role, "manage_organisation")) {
    return { error: "You do not have permission to update organisation settings." };
  }

  const regions = String(formData.get("operatingRegions") ?? "")
    .split(",")
    .map((r) => r.trim())
    .filter(Boolean);

  const parsed = createOrganisationSchema.safeParse({
    name: formData.get("name"),
    utilityType: formData.get("utilityType"),
    employeeCount: formData.get("employeeCount") || undefined,
    operatingRegions: regions,
    regulatoryEnvironment: formData.get("regulatoryEnvironment") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("organisations")
    .update({
      name: parsed.data.name,
      utility_type: parsed.data.utilityType,
      employee_count: parsed.data.employeeCount ?? null,
      operating_regions: parsed.data.operatingRegions,
      regulatory_environment: parsed.data.regulatoryEnvironment ?? null,
    })
    .eq("id", ctx.organisationId);
  if (error) return { error: error.message };

  await supabase.from("activity_logs").insert({
    organisation_id: ctx.organisationId,
    user_id: ctx.userId,
    action: "organisation_settings_updated",
    entity_type: "organisation",
    entity_id: ctx.organisationId,
    metadata: { name: parsed.data.name },
  });

  revalidatePath("/admin/organisation");
  return { success: true };
}

export async function addBusinessAreaAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasPermission(ctx.role, "configure_business_areas")) {
    return { error: "You do not have permission to configure business areas." };
  }

  const parsed = businessAreaSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("business_areas").insert({
    organisation_id: ctx.organisationId,
    name: parsed.data.name,
    description: parsed.data.description ?? null,
  });
  if (error) return { error: error.message };

  revalidatePath("/admin/organisation");
  return { success: true };
}
