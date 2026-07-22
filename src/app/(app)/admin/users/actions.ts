"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { hasPermission } from "@/lib/domain/permissions";
import { inviteMemberSchema } from "@/lib/validation/entities";
import type { OrgRole } from "@/lib/types/domain";

export interface ActionState {
  error?: string;
}

const INVITATION_TTL_DAYS = 7;

export async function inviteMemberAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasPermission(ctx.role, "invite_employees")) {
    return { error: "You do not have permission to invite people to this organisation." };
  }

  const parsed = inviteMemberSchema.safeParse({
    email: formData.get("email"),
    role: formData.get("role"),
    businessAreaId: formData.get("businessAreaId") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const supabase = await createSupabaseServerClient();
  const expiresAt = new Date(Date.now() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();

  const { error } = await supabase.from("invitations").insert({
    organisation_id: ctx.organisationId,
    email: parsed.data.email.toLowerCase(),
    role: parsed.data.role,
    business_area_id: parsed.data.businessAreaId ?? null,
    token: randomUUID(),
    status: "pending",
    invited_by: ctx.userId,
    expires_at: expiresAt,
  });
  if (error) return { error: error.message };

  await supabase.from("activity_logs").insert({
    organisation_id: ctx.organisationId,
    user_id: ctx.userId,
    action: "member_invited",
    entity_type: "invitation",
    entity_id: null,
    metadata: { email: parsed.data.email, role: parsed.data.role },
  });

  revalidatePath("/admin/users");
  return {};
}

export async function revokeInvitationAction(invitationId: string): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasPermission(ctx.role, "invite_employees")) {
    return { error: "You do not have permission to manage invitations." };
  }

  const supabase = await createSupabaseServerClient();
  await supabase
    .from("invitations")
    .update({ status: "revoked" })
    .eq("id", invitationId)
    .eq("organisation_id", ctx.organisationId);

  revalidatePath("/admin/users");
  return {};
}

export async function updateMemberRoleAction(memberId: string, role: OrgRole): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasPermission(ctx.role, "manage_users")) {
    return { error: "You do not have permission to change member roles." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("organisation_members")
    .update({ role })
    .eq("id", memberId)
    .eq("organisation_id", ctx.organisationId);
  if (error) return { error: error.message };

  await supabase.from("activity_logs").insert({
    organisation_id: ctx.organisationId,
    user_id: ctx.userId,
    action: "member_role_updated",
    entity_type: "organisation_member",
    entity_id: memberId,
    metadata: { role },
  });

  revalidatePath("/admin/users");
  return {};
}

export async function setMemberStatusAction(
  memberId: string,
  memberUserId: string,
  status: "active" | "suspended"
): Promise<ActionState> {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasPermission(ctx.role, "manage_users")) {
    return { error: "You do not have permission to manage members." };
  }
  if (memberUserId === ctx.userId) return { error: "You cannot change your own membership status." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("organisation_members")
    .update({ status })
    .eq("id", memberId)
    .eq("organisation_id", ctx.organisationId);
  if (error) return { error: error.message };

  await supabase.from("activity_logs").insert({
    organisation_id: ctx.organisationId,
    user_id: ctx.userId,
    action: status === "suspended" ? "member_suspended" : "member_reactivated",
    entity_type: "organisation_member",
    entity_id: memberId,
    metadata: {},
  });

  revalidatePath("/admin/users");
  return {};
}
