import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { hasPermission } from "@/lib/domain/permissions";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/utils";
import { AskForm } from "./ask-form";

export default async function AskPage() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/org-setup");
  if (!hasPermission(ctx.role, "ask_questions")) redirect("/dashboard");

  const supabase = await createSupabaseServerClient();
  const { data: recentQueries } = await supabase
    .from("qa_queries")
    .select("id, question, has_approved_answer, created_at")
    .eq("organisation_id", ctx.organisationId)
    .eq("asked_by", ctx.userId)
    .order("created_at", { ascending: false })
    .limit(8);

  const canRouteToExpert = hasPermission(ctx.role, "request_expert_clarification");

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <AskForm canRouteToExpert={canRouteToExpert} />
      </div>

      <Card className="h-fit">
        <CardHeader>
          <CardTitle>Your recent questions</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {(!recentQueries || recentQueries.length === 0) && (
            <p className="text-sm text-muted-foreground">You haven&apos;t asked InfraMind anything yet.</p>
          )}
          {recentQueries?.map((q) => (
            <div key={q.id} className="flex flex-col gap-1 border-b border-border pb-2 text-sm last:border-0">
              <p className="text-foreground">{q.question}</p>
              <div className="flex items-center justify-between">
                <Badge variant={q.has_approved_answer ? "low" : "medium"}>
                  {q.has_approved_answer ? "Answered" : "No validated answer"}
                </Badge>
                <span className="text-xs text-muted-foreground">{formatDate(q.created_at)}</span>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
