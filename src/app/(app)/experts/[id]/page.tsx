import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { hasPermission } from "@/lib/domain/permissions";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RiskBadge } from "@/components/risk-badge";
import { formatDate, monthsUntil } from "@/lib/utils";
import type { Expert, ExpertExpertiseArea, InterviewSession, KnowledgeRisk } from "@/lib/types/domain";

function initials(name: string) {
  return name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}

export default async function ExpertDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/org-setup");

  const supabase = await createSupabaseServerClient();
  const [{ data: expert }, { data: expertiseAreas }, { data: programmeLinks }, { data: sessions }, { data: risks }] =
    await Promise.all([
      supabase.from("experts").select("*").eq("id", id).eq("organisation_id", ctx.organisationId).single(),
      supabase.from("expert_expertise_areas").select("*").eq("expert_id", id),
      supabase.from("programme_experts").select("programme_id, knowledge_programmes(id, name, status)").eq("expert_id", id),
      supabase.from("interview_sessions").select("*").eq("expert_id", id).order("created_at", { ascending: false }),
      supabase
        .from("knowledge_risks")
        .select("*")
        .eq("organisation_id", ctx.organisationId)
        .or(`primary_expert_id.eq.${id},secondary_expert_ids.cs.{${id}}`),
    ]);

  if (!expert) notFound();
  const e = expert as Expert;
  const areas = (expertiseAreas ?? []) as ExpertExpertiseArea[];
  const sessionList = (sessions ?? []) as InterviewSession[];
  const riskList = (risks ?? []) as KnowledgeRisk[];
  const months = monthsUntil(e.planned_departure_date);
  const canScheduleInterview = hasPermission(ctx.role, "assign_experts") || hasPermission(ctx.role, "complete_interviews");

  return (
    <div className="flex flex-col gap-6">
      <Link href="/experts" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to experts
      </Link>

      <div className="flex items-center gap-4">
        <Avatar className="h-14 w-14">
          <AvatarFallback className="text-base">{initials(e.name)}</AvatarFallback>
        </Avatar>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">{e.name}</h1>
          <p className="text-sm text-muted-foreground">{e.job_title ?? "—"} {e.department ? `· ${e.department}` : ""}</p>
        </div>
        {e.planned_departure_date && (
          <Badge variant={months !== null && months <= 6 ? "critical" : "outline"} className="ml-auto">
            Leaving {formatDate(e.planned_departure_date)}
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Profile</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
              <Field label="Years of experience" value={e.years_experience !== null ? String(e.years_experience) : undefined} />
              <Field label="Region" value={e.region ?? undefined} />
              <Field label="Interview completion" value={`${e.interview_completion_rate}%`} />
              <Field label="Records created" value={String(e.knowledge_records_created)} />
              <Field label="Records validated" value={String(e.knowledge_records_validated)} />
              <Field label="Contribution score" value={String(e.contribution_score)} />
            </CardContent>
          </Card>

          {e.critical_responsibilities && (
            <Card>
              <CardHeader>
                <CardTitle>Critical responsibilities</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-foreground">{e.critical_responsibilities}</CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Expertise areas</CardTitle>
            </CardHeader>
            <CardContent>
              {areas.length === 0 ? (
                <p className="text-sm text-muted-foreground">No expertise areas recorded.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {areas.map((a) => (
                    <Badge key={a.id} variant="outline">{a.area}</Badge>
                  ))}
                </div>
              )}
              {e.certifications.length > 0 && (
                <>
                  <p className="mb-1 mt-4 text-xs font-medium uppercase tracking-wide text-muted-foreground">Certifications</p>
                  <div className="flex flex-wrap gap-1.5">
                    {e.certifications.map((c) => (
                      <Badge key={c} variant="secondary">{c}</Badge>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Interview sessions</CardTitle>
              {canScheduleInterview && (
                <Link href={`/interviews/new?expertId=${e.id}`}>
                  <Button type="button" size="sm" variant="outline">Start interview</Button>
                </Link>
              )}
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {sessionList.length === 0 && <p className="text-sm text-muted-foreground">No interviews yet.</p>}
              {sessionList.map((s) => (
                <Link
                  key={s.id}
                  href={`/interviews/${s.id}`}
                  className="flex items-center justify-between rounded-md border border-border p-3 text-sm hover:bg-muted/40"
                >
                  <span className="font-medium text-foreground">{s.topic}</span>
                  <Badge variant="outline">{s.status.replaceAll("_", " ")}</Badge>
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Programmes</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {(!programmeLinks || programmeLinks.length === 0) && (
                <p className="text-sm text-muted-foreground">Not assigned to any programme yet.</p>
              )}
              {(programmeLinks ?? []).map((pl) => {
                const prog = Array.isArray(pl.knowledge_programmes) ? pl.knowledge_programmes[0] : pl.knowledge_programmes;
                if (!prog) return null;
                return (
                  <Link
                    key={prog.id}
                    href={`/programmes/${prog.id}`}
                    className="flex items-center justify-between rounded-md border border-border p-3 text-sm hover:bg-muted/40"
                  >
                    <span className="font-medium text-foreground">{prog.name}</span>
                    <Badge variant="outline">{prog.status}</Badge>
                  </Link>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Knowledge risks involving this expert</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {riskList.length === 0 && <p className="text-sm text-muted-foreground">No linked knowledge risks.</p>}
              {riskList.map((r) => (
                <Link
                  key={r.id}
                  href={`/risks/${r.id}`}
                  className="flex items-center justify-between rounded-md border border-border p-3 text-sm hover:bg-muted/40"
                >
                  <span className="font-medium text-foreground">{r.knowledge_area}</span>
                  <RiskBadge rating={r.overall_risk_rating} />
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-foreground">{value || "—"}</p>
    </div>
  );
}
