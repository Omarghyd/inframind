import { redirect } from "next/navigation";
import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { hasPermission } from "@/lib/domain/permissions";
import { SENSITIVITY_LABELS } from "@/lib/domain/labels";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/utils";
import type { SensitivityLevel } from "@/lib/types/domain";

const SENSITIVITY_LEVELS = Object.keys(SENSITIVITY_LABELS) as SensitivityLevel[];

export default async function AdminSecurityPage() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/org-setup");
  if (!hasPermission(ctx.role, "view_org_reporting")) redirect("/dashboard");

  const supabase = await createSupabaseServerClient();
  const today = new Date().toISOString().slice(0, 10);

  const [{ data: records }, { data: openDisagreements }, { data: recentActivity }] = await Promise.all([
    supabase
      .from("knowledge_records")
      .select("id, sensitivity_level, review_due_date, is_deleted")
      .eq("organisation_id", ctx.organisationId)
      .eq("is_deleted", false),
    supabase
      .from("knowledge_disagreements")
      .select("id, knowledge_record_id, created_at")
      .eq("status", "open")
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("activity_logs")
      .select("id, action, entity_type, user_id, created_at")
      .eq("organisation_id", ctx.organisationId)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const recordList = records ?? [];
  const sensitivityCounts = SENSITIVITY_LEVELS.reduce<Record<SensitivityLevel, number>>((acc, level) => {
    acc[level] = recordList.filter((r) => r.sensitivity_level === level).length;
    return acc;
  }, {} as Record<SensitivityLevel, number>);
  const overdueCount = recordList.filter((r) => r.review_due_date && r.review_due_date <= today).length;

  const actorIds = [...new Set((recentActivity ?? []).map((a) => a.user_id).filter(Boolean) as string[])];
  const { data: profiles } = actorIds.length
    ? await supabase.from("user_profiles").select("id, full_name").in("id", actorIds)
    : { data: [] };
  const nameById = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Security & governance</h1>
        <p className="text-sm text-muted-foreground">
          Oversight of sensitive knowledge, unresolved disagreements, and access-relevant activity across the organisation.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Overdue reviews</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">{overdueCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Restricted / safety-sensitive records</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">
              {sensitivityCounts.restricted + sensitivityCounts.safety_sensitive}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Open disagreements</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">{openDisagreements?.length ?? 0}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Records by sensitivity</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          {SENSITIVITY_LEVELS.map((level) => (
            <Badge key={level} variant="outline">
              {SENSITIVITY_LABELS[level]}: {sensitivityCounts[level]}
            </Badge>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Open disagreements</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {(!openDisagreements || openDisagreements.length === 0) && (
            <p className="text-sm text-muted-foreground">No open disagreements.</p>
          )}
          {openDisagreements?.map((d) => (
            <Link
              key={d.id}
              href={`/library/${d.knowledge_record_id}`}
              className="flex items-center justify-between rounded-md border border-border p-3 text-sm hover:bg-muted/40"
            >
              <span className="text-foreground">View record</span>
              <span className="text-xs text-muted-foreground">Raised {formatDate(d.created_at)}</span>
            </Link>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent activity</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {(!recentActivity || recentActivity.length === 0) && (
            <p className="text-sm text-muted-foreground">No activity recorded yet.</p>
          )}
          {recentActivity?.map((a) => (
            <div key={a.id} className="flex items-center justify-between border-b border-border pb-2 text-sm last:border-0">
              <div>
                <span className="font-medium capitalize text-foreground">{a.action.replaceAll("_", " ")}</span>
                <span className="text-muted-foreground"> · {a.entity_type.replaceAll("_", " ")}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>{a.user_id ? nameById.get(a.user_id) ?? "Unknown" : "System"}</span>
                <span>{formatDate(a.created_at)}</span>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
