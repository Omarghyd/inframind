import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { hasPermission } from "@/lib/domain/permissions";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { INTERVIEW_STAGE_LABELS } from "@/lib/validation/enums";
import { formatDate } from "@/lib/utils";

const STATUS_VARIANT: Record<string, "outline" | "low" | "medium" | "high" | "critical"> = {
  not_started: "outline",
  in_progress: "medium",
  paused: "high",
  awaiting_expert_review: "medium",
  awaiting_manager_review: "medium",
  completed: "low",
};

interface SessionRow {
  id: string;
  topic: string;
  status: string;
  current_stage: string | null;
  completion_percentage: number;
  created_at: string;
  experts: { name: string } | { name: string }[] | null;
}

export default async function InterviewsPage() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/org-setup");

  const supabase = await createSupabaseServerClient();
  const { data: sessions } = await supabase
    .from("interview_sessions")
    .select("id, topic, status, current_stage, completion_percentage, created_at, experts(name)")
    .eq("organisation_id", ctx.organisationId)
    .order("created_at", { ascending: false });

  const canSchedule = hasPermission(ctx.role, "assign_experts") || hasPermission(ctx.role, "complete_interviews");
  const list = (sessions ?? []) as unknown as SessionRow[];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Expert interviews</h1>
          <p className="text-sm text-muted-foreground">
            AI-guided, one-question-at-a-time interviews that turn what experts know into structured knowledge.
          </p>
        </div>
        {canSchedule && (
          <Link href="/interviews/new">
            <Button type="button">Schedule interview</Button>
          </Link>
        )}
      </div>

      {list.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No interviews scheduled yet.
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {list.map((s) => {
            const expert = Array.isArray(s.experts) ? s.experts[0] : s.experts;
            return (
              <Link key={s.id} href={`/interviews/${s.id}`}>
                <Card className="transition-colors hover:border-primary/40">
                  <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="font-semibold text-foreground">{s.topic}</h3>
                      <p className="text-sm text-muted-foreground">
                        {expert?.name ?? "Unassigned"} · Scheduled {formatDate(s.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 sm:w-64">
                      <Progress value={s.completion_percentage} className="flex-1" />
                      <span className="w-9 text-right text-xs text-muted-foreground">{s.completion_percentage}%</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {s.current_stage && <Badge variant="outline">{INTERVIEW_STAGE_LABELS[s.current_stage]}</Badge>}
                      <Badge variant={STATUS_VARIANT[s.status] ?? "outline"}>{s.status.replaceAll("_", " ")}</Badge>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
