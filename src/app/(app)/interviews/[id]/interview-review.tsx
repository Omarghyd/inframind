import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KNOWLEDGE_TYPE_LABELS } from "@/lib/validation/enums";
import { VALIDATION_STATUS_LABELS } from "@/lib/domain/labels";
import type { InterviewMessage, InterviewSummary, KnowledgeRecord } from "@/lib/types/domain";

export function InterviewReview({
  messages,
  summary,
  extractedRecords,
}: {
  messages: InterviewMessage[];
  summary: InterviewSummary | null;
  extractedRecords: KnowledgeRecord[];
}) {
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Extracted knowledge records</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {extractedRecords.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No knowledge records were extracted from this interview yet.
            </p>
          ) : (
            extractedRecords.map((r) => (
              <Link
                key={r.id}
                href={`/library/${r.id}`}
                className="flex items-center justify-between gap-3 rounded-md border border-border p-3 text-sm hover:bg-muted/40"
              >
                <div>
                  <p className="font-medium text-foreground">{r.title}</p>
                  <p className="text-xs text-muted-foreground">{KNOWLEDGE_TYPE_LABELS[r.knowledge_type]}</p>
                </div>
                <Badge variant="outline">{VALIDATION_STATUS_LABELS[r.validation_status]}</Badge>
              </Link>
            ))
          )}
        </CardContent>
      </Card>

      {summary ? (
        <Card>
          <CardHeader>
            <CardTitle>Interview summary</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 text-sm">
            <p className="text-foreground">{summary.summary}</p>
            {summary.key_points.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Key points</p>
                <ul className="list-disc pl-5 text-foreground">
                  {summary.key_points.map((k, i) => (
                    <li key={i}>{k}</li>
                  ))}
                </ul>
              </div>
            )}
            {summary.follow_up_topics.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Follow-up topics</p>
                <div className="flex flex-wrap gap-1.5">
                  {summary.follow_up_topics.map((t) => (
                    <Badge key={t} variant="outline">{t}</Badge>
                  ))}
                </div>
              </div>
            )}
            {summary.related_experts.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Related experts mentioned</p>
                <div className="flex flex-wrap gap-1.5">
                  {summary.related_experts.map((e) => (
                    <Badge key={e} variant="outline">{e}</Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <p className="text-sm text-muted-foreground">No summary was generated for this interview.</p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Full transcript</CardTitle>
        </CardHeader>
        <CardContent className="flex max-h-[32rem] flex-col gap-3 overflow-y-auto">
          {messages.map((m) => (
            <div key={m.id} className={`flex flex-col gap-1 ${m.role === "expert" ? "items-end" : "items-start"}`}>
              <div
                className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                  m.role === "expert" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"
                }`}
              >
                {m.content}
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                {m.is_uncertain && <span className="italic">marked uncertain</span>}
                {m.is_flagged_sensitive && (
                  <span className="flex items-center gap-0.5 text-risk-high"><AlertTriangle className="h-3 w-3" /> sensitive</span>
                )}
                {m.corrected_from && <span>corrected</span>}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
