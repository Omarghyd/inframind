import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { OrgRole, Organisation, UserProfile } from "@/lib/types/domain";

export interface CurrentUserContext {
  userId: string;
  email: string;
  profile: UserProfile | null;
  organisationId: string;
  role: OrgRole;
  businessAreaId: string | null;
  organisation: Organisation;
}

// The single place server components/actions call to resolve "who is this
// and what org/role are they acting as". Returns null if not signed in or
// not yet attached to an organisation (caller should redirect accordingly).
export async function getCurrentUserContext(): Promise<CurrentUserContext | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profile }, { data: member }] = await Promise.all([
    supabase.from("user_profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("organisation_members")
      .select("*, organisations(*)")
      .eq("user_id", user.id)
      .eq("status", "active")
      .maybeSingle(),
  ]);

  if (!member || !member.organisations) return null;

  return {
    userId: user.id,
    email: user.email ?? "",
    profile: profile as UserProfile | null,
    organisationId: member.organisation_id,
    role: member.role as OrgRole,
    businessAreaId: member.business_area_id,
    organisation: member.organisations as unknown as Organisation,
  };
}
