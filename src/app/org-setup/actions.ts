"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createOrganisationSchema } from "@/lib/validation/entities";

export interface OrgSetupState {
  error?: string;
}

export async function createOrganisationAction(_prev: OrgSetupState, formData: FormData): Promise<OrgSetupState> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "You must be logged in." };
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

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const { data: org, error: orgError } = await supabase
    .from("organisations")
    .insert({
      name: parsed.data.name,
      utility_type: parsed.data.utilityType,
      employee_count: parsed.data.employeeCount ?? null,
      operating_regions: parsed.data.operatingRegions,
      regulatory_environment: parsed.data.regulatoryEnvironment ?? null,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (orgError || !org) {
    return { error: orgError?.message ?? "Could not create organisation." };
  }

  const { error: memberError } = await supabase.from("organisation_members").insert({
    organisation_id: org.id,
    user_id: user.id,
    role: "org_admin",
    status: "active",
  });

  if (memberError) {
    return { error: memberError.message };
  }

  await supabase.from("activity_logs").insert({
    organisation_id: org.id,
    user_id: user.id,
    action: "organisation_created",
    entity_type: "organisation",
    entity_id: org.id,
    metadata: { name: parsed.data.name },
  });

  redirect("/dashboard");
}

export interface JoinState {
  error?: string;
}

export async function acceptInvitationAction(_prev: JoinState, formData: FormData): Promise<JoinState> {
  const supabase = await createSupabaseServerClient();
  const token = String(formData.get("token") ?? "").trim();
  if (!token) return { error: "Enter your invitation code." };

  const { error } = await supabase.rpc("accept_invitation", { p_token: token });
  if (error) {
    return { error: error.message };
  }

  redirect("/dashboard");
}
