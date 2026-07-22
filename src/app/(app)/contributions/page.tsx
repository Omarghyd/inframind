import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { hasPermission } from "@/lib/domain/permissions";
import { CONTRIBUTION_SCORE_DISCLAIMER, calculateContributionScore, scoreBreakdownByType } from "@/lib/domain/contribution-scoring";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Info } from "lucide-react";
import type { ContributionEvent, ContributionEventType } from "@/lib/types/domain";

const EVENT_TYPE_LABELS: Record<ContributionEventType, string> = {
  interview_completed: "Interviews completed",
  record_expert_approved: "Statements self-approved",
  record_peer_validated: "Records peer/manager validated",
  critical_gap_resolved: "Critical gaps resolved",
  helpful_feedback_received: "Helpful feedback received",
  record_referenced_in_answer: "Referenced in Ask InfraMind answers",
  knowledge_updated_before_outdated: "Knowledge refreshed before going stale",
};

export default async function ContributionsPage() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/org-setup");

  const supabase = await createSupabaseServerClient();
  // RLS scopes this to the caller's own events unless they're a knowledge
  // manager/admin, in which case all org events are visible — see contrib_select.
  const { data: events } = await supabase
    .from("contribution_events")
    .select("*")
    .eq("organisation_id", ctx.organisationId);

  const eventList = (events ?? []) as ContributionEvent[];
  const ownEvents = eventList.filter((e) => e.user_id === ctx.userId);
  const ownScore = calculateContributionScore(ownEvents);
  const ownBreakdown = scoreBreakdownByType(ownEvents);

  const canSeeLeaderboard = hasPermission(ctx.role, "view_org_reporting");
  let leaderboard: { userId: string; name: string; score: number }[] = [];
  if (canSeeLeaderboard) {
    const scoreByUser = new Map<string, number>();
    for (const e of eventList) {
      scoreByUser.set(e.user_id, (scoreByUser.get(e.user_id) ?? 0) + e.points);
    }
    const userIds = [...scoreByUser.keys()];
    const { data: profiles } = userIds.length
      ? await supabase.from("user_profiles").select("id, full_name").in("id", userIds)
      : { data: [] };
    const nameById = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));
    leaderboard = userIds
      .map((userId) => ({ userId, name: nameById.get(userId) ?? "Unknown", score: scoreByUser.get(userId) ?? 0 }))
      .sort((a, b) => b.score - a.score);
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Knowledge contribution</h1>
        <p className="text-sm text-muted-foreground">Recognising the people who share and validate operational knowledge.</p>
      </div>

      <div className="flex items-start gap-2 rounded-md border border-primary/30 bg-primary/5 p-3 text-sm text-foreground">
        <Info className="h-4 w-4 shrink-0 text-primary" />
        <p>{CONTRIBUTION_SCORE_DISCLAIMER}</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Your contribution</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-3xl font-semibold text-foreground">{ownScore} pts</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(Object.keys(EVENT_TYPE_LABELS) as ContributionEventType[]).map((type) => (
                <div key={type} className="flex items-center justify-between rounded-md border border-border p-2 text-sm">
                  <span className="text-foreground">{EVENT_TYPE_LABELS[type]}</span>
                  <Badge variant="outline">{ownBreakdown[type]}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {canSeeLeaderboard && (
          <Card>
            <CardHeader>
              <CardTitle>Organisation leaderboard</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {leaderboard.length === 0 && <p className="text-sm text-muted-foreground">No contributions recorded yet.</p>}
              {leaderboard.map((entry, i) => (
                <div key={entry.userId} className="flex items-center justify-between rounded-md border border-border p-2 text-sm">
                  <span className="text-foreground">{i + 1}. {entry.name}</span>
                  <span className="font-medium text-foreground">{entry.score} pts</span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
