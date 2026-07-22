import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { hasPermission, ROLE_LABELS } from "@/lib/domain/permissions";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/utils";
import { InviteMemberForm, MemberRoleSelect, MemberStatusButton, RevokeInvitationButton } from "./users-client";
import type { OrgRole } from "@/lib/types/domain";

export default async function AdminUsersPage() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/org-setup");
  if (!hasPermission(ctx.role, "manage_users")) redirect("/dashboard");

  const supabase = await createSupabaseServerClient();
  const [{ data: members }, { data: invitations }, { data: businessAreas }] = await Promise.all([
    supabase.from("organisation_members").select("*").eq("organisation_id", ctx.organisationId).order("created_at"),
    supabase
      .from("invitations")
      .select("*")
      .eq("organisation_id", ctx.organisationId)
      .eq("status", "pending")
      .order("created_at", { ascending: false }),
    supabase.from("business_areas").select("id, name").eq("organisation_id", ctx.organisationId).order("name"),
  ]);

  const memberList = members ?? [];
  const profileIds = memberList.map((m) => m.user_id);
  const { data: profiles } = profileIds.length
    ? await supabase.from("user_profiles").select("id, full_name, email").in("id", profileIds)
    : { data: [] };
  const profileById = new Map((profiles ?? []).map((p) => [p.id, p]));

  const canInvite = hasPermission(ctx.role, "invite_employees");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Users</h1>
        <p className="text-sm text-muted-foreground">Manage who has access to {ctx.organisation.name} and what they can do.</p>
      </div>

      {canInvite && (
        <Card>
          <CardHeader>
            <CardTitle>Invite someone</CardTitle>
          </CardHeader>
          <CardContent>
            <InviteMemberForm businessAreas={businessAreas ?? []} />
          </CardContent>
        </Card>
      )}

      {invitations && invitations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Pending invitations</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {invitations.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between rounded-md border border-border p-3 text-sm">
                <div>
                  <p className="font-medium text-foreground">{inv.email}</p>
                  <p className="text-xs text-muted-foreground">
                    {ROLE_LABELS[inv.role as OrgRole]} · expires {formatDate(inv.expires_at)}
                  </p>
                </div>
                {canInvite && <RevokeInvitationButton invitationId={inv.id} />}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Members</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {memberList.map((m) => {
            const profile = profileById.get(m.user_id);
            return (
              <div key={m.id} className="flex items-center justify-between gap-3 rounded-md border border-border p-3 text-sm">
                <div>
                  <p className="font-medium text-foreground">{profile?.full_name ?? "Unknown"}</p>
                  <p className="text-xs text-muted-foreground">{profile?.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  {m.status === "suspended" && <Badge variant="high">Suspended</Badge>}
                  <MemberRoleSelect memberId={m.id} currentRole={m.role as OrgRole} />
                  <MemberStatusButton memberId={m.id} memberUserId={m.user_id} status={m.status as "active" | "suspended"} />
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
