import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { getReferenceData } from "@/lib/db/reference-data";
import { hasPermission } from "@/lib/domain/permissions";
import { CRITICALITY_LABELS, PROGRAMME_STATUS_LABELS } from "@/lib/domain/labels";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDate } from "@/lib/utils";
import { AddTopicForm, AssignExpertForm, DetectGapsButton, ProgrammeStatusForm } from "./programme-tabs-client";
import type { InterviewSession, KnowledgeProgramme, KnowledgeRecord, KnowledgeTopic } from "@/lib/types/domain";

export default async function ProgrammeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/org-setup");

  const supabase = await createSupabaseServerClient();
  const [{ data: programme }, { data: programmeExperts }, { data: topics }, { data: sessions }, { data: records }, referenceData] =
    await Promise.all([
      supabase.from("knowledge_programmes").select("*").eq("id", id).eq("organisation_id", ctx.organisationId).single(),
      supabase.from("programme_experts").select("expert_id, role_in_programme").eq("programme_id", id),
      supabase.from("knowledge_topics").select("*").eq("programme_id", id).order("sequence_order"),
      supabase.from("interview_sessions").select("*").eq("programme_id", id).order("created_at", { ascending: false }),
      supabase.from("knowledge_records").select("*").eq("programme_id", id).eq("is_deleted", false),
      getReferenceData(ctx.organisationId),
    ]);

  if (!programme) notFound();
  const p = programme as KnowledgeProgramme;

  const expertById = new Map(referenceData.experts.map((e) => [e.id, e]));
  const businessAreaById = new Map(referenceData.businessAreas.map((b) => [b.id, b.name]));
  const assignedExpertIds = new Set((programmeExperts ?? []).map((pe) => pe.expert_id));
  const unassignedExperts = referenceData.experts.filter((e) => !assignedExpertIds.has(e.id));

  const canManage = hasPermission(ctx.role, "create_programmes");
  const canScheduleInterview = hasPermission(ctx.role, "assign_experts") || hasPermission(ctx.role, "complete_interviews");
  const canDetectGaps = hasPermission(ctx.role, "identify_knowledge_risks");
  const topicList = (topics ?? []) as KnowledgeTopic[];
  const sessionList = (sessions ?? []) as InterviewSession[];
  const recordList = (records ?? []) as KnowledgeRecord[];
  const gapTopics = topicList.filter((t) => t.status === "gap_identified");

  return (
    <div className="flex flex-col gap-6">
      <Link href="/programmes" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to programmes
      </Link>

      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">{p.name}</h1>
            <Badge variant="outline">{PROGRAMME_STATUS_LABELS[p.status]}</Badge>
          </div>
          {p.description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{p.description}</p>}
        </div>
        {canManage && <ProgrammeStatusForm programmeId={p.id} currentStatus={p.status} />}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Progress</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">{p.progress}%</p>
            <Progress value={p.progress} className="mt-2" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Priority</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">{CRITICALITY_LABELS[p.priority]}</p>
            <p className="mt-2 text-xs text-muted-foreground">
              {p.business_area_id ? businessAreaById.get(p.business_area_id) ?? "—" : "No business area set"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Target completion</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">
              {p.target_completion_date ? formatDate(p.target_completion_date) : "Not set"}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              {p.start_date ? `Started ${formatDate(p.start_date)}` : "Not started"}
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="experts">
        <TabsList>
          <TabsTrigger value="experts">Experts</TabsTrigger>
          <TabsTrigger value="topics">Topics</TabsTrigger>
          <TabsTrigger value="sessions">Interview sessions</TabsTrigger>
          <TabsTrigger value="gaps">Gaps</TabsTrigger>
          <TabsTrigger value="records">Knowledge records</TabsTrigger>
        </TabsList>

        <TabsContent value="experts">
          <Card>
            <CardHeader>
              <CardTitle>Contributing experts</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {[...assignedExpertIds].length === 0 && (
                <p className="text-sm text-muted-foreground">No experts assigned yet.</p>
              )}
              <div className="flex flex-col gap-2">
                {[...assignedExpertIds].map((eid) => {
                  const expert = expertById.get(eid);
                  if (!expert) return null;
                  return (
                    <Link
                      key={eid}
                      href={`/experts/${eid}`}
                      className="flex items-center justify-between rounded-md border border-border p-3 text-sm hover:bg-muted/40"
                    >
                      <span className="font-medium text-foreground">{expert.name}</span>
                      <span className="text-muted-foreground">{expert.job_title ?? ""}</span>
                    </Link>
                  );
                })}
              </div>
              {canManage && <AssignExpertForm programmeId={p.id} experts={unassignedExperts} />}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="topics">
          <Card>
            <CardHeader>
              <CardTitle>Topics to cover</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {topicList.length === 0 && <p className="text-sm text-muted-foreground">No topics defined yet.</p>}
              {topicList.map((t) => (
                <div key={t.id} className="flex items-center justify-between rounded-md border border-border p-3 text-sm">
                  <span className="text-foreground">{t.title}</span>
                  <Badge variant={t.status === "covered" ? "low" : t.status === "gap_identified" ? "high" : "outline"}>
                    {t.status.replaceAll("_", " ")}
                  </Badge>
                </div>
              ))}
              {canManage && <AddTopicForm programmeId={p.id} />}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sessions">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Interview sessions</CardTitle>
              {canScheduleInterview && (
                <Link href={`/interviews/new?programmeId=${p.id}`}>
                  <Button type="button" size="sm" variant="outline">Start interview</Button>
                </Link>
              )}
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {sessionList.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No interviews started yet.
                </p>
              )}
              {sessionList.map((s) => {
                const expert = expertById.get(s.expert_id);
                return (
                  <Link
                    key={s.id}
                    href={`/interviews/${s.id}`}
                    className="flex items-center justify-between rounded-md border border-border p-3 text-sm hover:bg-muted/40"
                  >
                    <div>
                      <p className="font-medium text-foreground">{s.topic}</p>
                      <p className="text-xs text-muted-foreground">{expert?.name ?? "Unknown expert"}</p>
                    </div>
                    <Badge variant="outline">{s.status.replaceAll("_", " ")}</Badge>
                  </Link>
                );
              })}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="gaps">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Gaps requiring follow-up</CardTitle>
              {canDetectGaps && <DetectGapsButton programmeId={p.id} />}
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {gapTopics.length === 0 ? (
                <p className="text-sm text-muted-foreground">No gaps identified yet.</p>
              ) : (
                gapTopics.map((t) => (
                  <div key={t.id} className="rounded-md border border-risk-high/30 bg-risk-high/5 p-3 text-sm text-foreground">
                    {t.title}
                    {t.description && <p className="mt-1 text-xs text-muted-foreground">{t.description}</p>}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="records">
          <Card>
            <CardHeader>
              <CardTitle>Knowledge records produced</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {recordList.length === 0 && <p className="text-sm text-muted-foreground">No knowledge records yet.</p>}
              {recordList.map((r) => (
                <Link
                  key={r.id}
                  href={`/library/${r.id}`}
                  className="flex items-center justify-between rounded-md border border-border p-3 text-sm hover:bg-muted/40"
                >
                  <span className="font-medium text-foreground">{r.title}</span>
                  <Badge variant="outline">{r.validation_status.replaceAll("_", " ")}</Badge>
                </Link>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
