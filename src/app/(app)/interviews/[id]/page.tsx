import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Check } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { hasPermission } from "@/lib/domain/permissions";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { INTERVIEW_STAGE_LABELS, INTERVIEW_STAGE_ORDER } from "@/lib/validation/enums";
import { InterviewChat } from "./interview-chat";
import { InterviewReview } from "./interview-review";
import { BeginInterviewButton } from "./begin-interview-button";
import type { InterviewMessage, InterviewSession, InterviewSummary, KnowledgeRecord } from "@/lib/types/domain";

export default async function InterviewSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/org-setup");

  const supabase = await createSupabaseServerClient();
  const { data: session } = await supabase
    .from("interview_sessions")
    .select("*")
    .eq("id", id)
    .eq("organisation_id", ctx.organisationId)
    .single();
  if (!session) notFound();

  const s = session as InterviewSession;

  const [{ data: expert }, { data: messages }, { data: summary }, { data: extractedRecords }] = await Promise.all([
    supabase.from("experts").select("name, job_title").eq("id", s.expert_id).single(),
    supabase.from("interview_messages").select("*").eq("interview_session_id", id).order("created_at", { ascending: true }),
    supabase.from("interview_summaries").select("*").eq("interview_session_id", id).maybeSingle(),
    supabase.from("knowledge_records").select("*").eq("source_interview_id", id).eq("is_deleted", false).order("created_at"),
  ]);

  const messageList = (messages ?? []) as InterviewMessage[];
  const canCorrect = hasPermission(ctx.role, "review_own_transcripts");
  const canFlag = hasPermission(ctx.role, "flag_sensitive_information");

  const isNotStarted = s.status === "not_started";
  const isLive = s.status === "in_progress" || s.status === "paused";
  const isReview = !isNotStarted && !isLive;

  return (
    <div className="flex flex-col gap-6">
      <Link href="/interviews" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to interviews
      </Link>

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">{s.topic}</h1>
          <p className="text-sm text-muted-foreground">
            {expert?.name ?? "Unknown expert"}{expert?.job_title ? ` — ${expert.job_title}` : ""}
          </p>
        </div>
        <Badge variant="outline">{s.status.replaceAll("_", " ")}</Badge>
      </div>

      {isNotStarted && (
        <Card>
          <CardHeader>
            <CardTitle>Interview structure</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            <p className="text-sm text-muted-foreground">
              InfraMind will guide {expert?.name ?? "the expert"} through a structured, one-question-at-a-time interview
              covering the stages below, adapting follow-up questions based on their answers.
            </p>
            <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {INTERVIEW_STAGE_ORDER.map((stage, i) => (
                <li key={stage} className="flex items-center gap-2 text-sm text-foreground">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-secondary text-xs text-secondary-foreground">
                    {i + 1}
                  </span>
                  {INTERVIEW_STAGE_LABELS[stage]}
                </li>
              ))}
            </ol>
            <BeginInterviewButton sessionId={s.id} />
          </CardContent>
        </Card>
      )}

      {isLive && (
        <InterviewChat session={s} messages={messageList} canCorrect={canCorrect} canFlag={canFlag} />
      )}

      {isReview && (
        <>
          <div className="flex items-center gap-2 rounded-md border border-border bg-muted/30 p-3 text-sm text-muted-foreground">
            <Check className="h-4 w-4 text-risk-low" />
            This interview is complete and is awaiting review. Transcript and generated summary are shown below.
          </div>
          <InterviewReview
            messages={messageList}
            summary={(summary as InterviewSummary | null) ?? null}
            extractedRecords={(extractedRecords ?? []) as KnowledgeRecord[]}
          />
        </>
      )}
    </div>
  );
}
