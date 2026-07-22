import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, BookMarked, ClipboardList, Users } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { hasPermission } from "@/lib/domain/permissions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RiskBadge } from "@/components/risk-badge";
import { formatDate, monthsUntil } from "@/lib/utils";
import type { ActivityLog, Expert, KnowledgeProgramme, KnowledgeRisk } from "@/lib/types/domain";

const ACTIVITY_LABELS: Record<string, string> = {
  knowledge_risk_created: "logged a knowledge risk",
  programme_created_from_risk: "started a knowledge-capture programme",
};

export default async function DashboardPage() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/org-setup");

  const supabase = await createSupabaseServerClient();
  const orgId = ctx.organisationId;

  const [
    { data: risks },
    { data: programmes },
    { data: experts },
    { count: recordsCount },
    { count: recordsAwaitingValidation },
    { count: interviewsCompletedCount },
    { data: activity },
  ] = await Promise.all([
    supabase.from("knowledge_risks").select("*").eq("organisation_id", orgId).order("risk_score", { ascending: false }),
    supabase.from("knowledge_programmes").select("*").eq("organisation_id", orgId),
    supabase.from("experts").select("*").eq("organisation_id", orgId),
    supabase.from("knowledge_records").select("id", { count: "exact", head: true }).eq("organisation_id", orgId).eq("is_deleted", false),
    supabase
      .from("knowledge_records")
      .select("id", { count: "exact", head: true })
      .eq("organisation_id", orgId)
      .eq("is_deleted", false)
      .in("validation_status", ["draft", "expert_approved"]),
    supabase.from("interview_sessions").select("id", { count: "exact", head: true }).eq("organisation_id", orgId).eq("status", "completed"),
    supabase
      .from("activity_logs")
      .select("*")
      .eq("organisation_id", orgId)
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const riskList = (risks ?? []) as KnowledgeRisk[];
  const programmeList = (programmes ?? []) as KnowledgeProgramme[];
  const expertList = (experts ?? []) as Expert[];
  const activityList = (activity ?? []) as ActivityLog[];

  const criticalRisks = riskList.filter((r) => r.overall_risk_rating === "critical");
  const highRisks = riskList.filter((r) => r.overall_risk_rating === "high");
  const activeProgrammes = programmeList.filter((p) => ["active", "draft"].includes(p.status));
  const avgCaptureProgress = riskList.length
    ? Math.round(riskList.reduce((sum, r) => sum + r.capture_progress, 0) / riskList.length)
    : 0;

  const departingExperts = expertList
    .filter((e) => e.planned_departure_date)
    .map((e) => ({ expert: e, months: monthsUntil(e.planned_departure_date) }))
    .filter((e) => e.months !== null && e.months <= 24)
    .sort((a, b) => (a.months ?? 0) - (b.months ?? 0));

  const businessAreaRisk = new Map<string, { count: number; totalScore: number }>();
  for (const r of riskList) {
    const key = r.business_area_id ?? "unassigned";
    const entry = businessAreaRisk.get(key) ?? { count: 0, totalScore: 0 };
    entry.count += 1;
    entry.totalScore += r.risk_score;
    businessAreaRisk.set(key, entry);
  }

  const canViewReporting = hasPermission(ctx.role, "view_org_reporting") || hasPermission(ctx.role, "monitor_capture_progress");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          A live view of where {ctx.organisation.name}&apos;s operational knowledge is at risk, and how capture is progressing.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<AlertTriangle className="h-4 w-4 text-risk-critical" />}
          label="Critical risks"
          value={criticalRisks.length}
          href="/risks"
        />
        <StatCard
          icon={<ClipboardList className="h-4 w-4 text-primary" />}
          label="Active programmes"
          value={activeProgrammes.length}
          href="/programmes"
        />
        <StatCard
          icon={<BookMarked className="h-4 w-4 text-primary" />}
          label="Knowledge records"
          value={recordsCount ?? 0}
          href="/library"
        />
        <StatCard
          icon={<Users className="h-4 w-4 text-primary" />}
          label="Experts approaching departure"
          value={departingExperts.length}
          href="/experts"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Highest-priority knowledge risks</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {riskList.length === 0 && (
              <p className="text-sm text-muted-foreground">No knowledge risks logged yet.</p>
            )}
            {[...criticalRisks, ...highRisks].slice(0, 6).map((r) => (
              <Link
                key={r.id}
                href={`/risks/${r.id}`}
                className="flex items-center justify-between gap-3 rounded-md border border-border p-3 text-sm hover:bg-muted/40"
              >
                <div>
                  <p className="font-medium text-foreground">{r.knowledge_area}</p>
                  <p className="text-xs text-muted-foreground">
                    {r.expert_count} {r.expert_count === 1 ? "person holds" : "people hold"} this knowledge · {r.capture_progress}% captured
                  </p>
                </div>
                <RiskBadge rating={r.overall_risk_rating} />
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Experts approaching departure</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {departingExperts.length === 0 && (
              <p className="text-sm text-muted-foreground">No known departures within the next 24 months.</p>
            )}
            {departingExperts.slice(0, 6).map(({ expert, months }) => (
              <Link
                key={expert.id}
                href={`/experts/${expert.id}`}
                className="flex items-center justify-between gap-3 rounded-md border border-border p-3 text-sm hover:bg-muted/40"
              >
                <div>
                  <p className="font-medium text-foreground">{expert.name}</p>
                  <p className="text-xs text-muted-foreground">{expert.job_title ?? "—"}</p>
                </div>
                <Badge variant={months !== null && months <= 6 ? "critical" : "outline"}>
                  {months !== null && months <= 1 ? "<1 month" : `${months} months`}
                </Badge>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      {canViewReporting && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Capture completion</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              <p className="text-3xl font-semibold text-foreground">{avgCaptureProgress}%</p>
              <p className="text-muted-foreground">Average capture progress across all logged knowledge risks.</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Interviews completed</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              <p className="text-3xl font-semibold text-foreground">{interviewsCompletedCount ?? 0}</p>
              <p className="text-muted-foreground">Expert interviews completed across all programmes.</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Awaiting validation</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              <p className="text-3xl font-semibold text-foreground">{recordsAwaitingValidation ?? 0}</p>
              <p className="text-muted-foreground">Knowledge records not yet peer- or manager-approved.</p>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Recent activity</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {activityList.length === 0 && <p className="text-sm text-muted-foreground">No activity recorded yet.</p>}
          {activityList.map((a) => (
            <div key={a.id} className="flex items-center justify-between text-sm">
              <span className="text-foreground">{ACTIVITY_LABELS[a.action] ?? a.action.replaceAll("_", " ")}</span>
              <span className="text-muted-foreground">{formatDate(a.created_at)}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ icon, label, value, href }: { icon: React.ReactNode; label: string; value: number; href: string }) {
  return (
    <Link href={href}>
      <Card className="transition-colors hover:border-primary/40">
        <CardContent className="flex items-center justify-between p-5">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
            <p className="text-2xl font-semibold text-foreground">{value}</p>
          </div>
          {icon}
        </CardContent>
      </Card>
    </Link>
  );
}
