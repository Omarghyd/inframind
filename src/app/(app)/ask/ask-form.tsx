"use client";

import { useActionState, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { Loader2, Search, ShieldQuestion, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { VALIDATION_STATUS_LABELS } from "@/lib/domain/labels";
import { formatDate } from "@/lib/utils";
import { askQuestionAction, routeToExpertAction, type AskState } from "./actions";

const CONFIDENCE_VARIANT: Record<string, "low" | "medium" | "high"> = { low: "low", medium: "medium", high: "high" };

export function AskForm({ canRouteToExpert }: { canRouteToExpert: boolean }) {
  const [state, formAction] = useActionState<AskState, FormData>(askQuestionAction, {});

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Ask InfraMind</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={formAction} className="flex flex-col gap-3">
            <Textarea
              name="question"
              rows={3}
              required
              placeholder="e.g. What should I check if the clarifier at Site 3 starts short-cycling?"
            />
            {state.error && <p className="text-sm text-destructive">{state.error}</p>}
            <SubmitButton />
            <p className="text-xs text-muted-foreground">
              Answers are built only from validated knowledge records in your organisation&apos;s library — never from
              general AI knowledge.
            </p>
          </form>
        </CardContent>
      </Card>

      {state.result && <AskResultCard result={state.result} canRouteToExpert={canRouteToExpert} />}
    </div>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="w-fit">
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
      Ask
    </Button>
  );
}

function AskResultCard({ result, canRouteToExpert }: { result: NonNullable<AskState["result"]>; canRouteToExpert: boolean }) {
  const [pending, startTransition] = useTransition();
  const [routed, setRouted] = useState(false);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{result.hasApprovedAnswer ? "Answer" : "No validated answer found"}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        {result.hasApprovedAnswer ? (
          <>
            <p className="whitespace-pre-wrap text-foreground">{result.answer}</p>
            {result.confidenceLevel && (
              <Badge variant={CONFIDENCE_VARIANT[result.confidenceLevel]} className="w-fit">
                {result.confidenceLevel} confidence
              </Badge>
            )}
          </>
        ) : (
          <div className="flex items-center gap-2 rounded-md border border-risk-medium/30 bg-risk-medium/5 p-3 text-risk-medium">
            <ShieldQuestion className="h-4 w-4 shrink-0" />
            <p>The knowledge library doesn&apos;t have a validated answer to this question yet.</p>
          </div>
        )}

        {result.caveats && <p className="text-muted-foreground">{result.caveats}</p>}

        {result.sources.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-border pt-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {result.hasApprovedAnswer ? "Sources" : "Possibly related records"}
            </p>
            {result.sources.map((s) => (
              <Link
                key={s.id}
                href={`/library/${s.id}`}
                className="flex flex-col gap-1 rounded-md border border-border p-2 hover:border-primary"
              >
                <span className="font-medium text-foreground">{s.title}</span>
                <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="outline">{VALIDATION_STATUS_LABELS[s.validationStatus]}</Badge>
                  <Badge variant={CONFIDENCE_VARIANT[s.confidenceLevel]}>{s.confidenceLevel} confidence</Badge>
                  {s.expertName && <span>Source: {s.expertName}</span>}
                  <span>Last reviewed {s.lastReviewed ? formatDate(s.lastReviewed) : "never"}</span>
                </span>
              </Link>
            ))}
          </div>
        )}

        {!result.hasApprovedAnswer && canRouteToExpert && result.suggestedExpert && (
          <div className="border-t border-border pt-3">
            {routed ? (
              <p className="text-sm text-muted-foreground">Routed to {result.suggestedExpert.name} for clarification.</p>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    await routeToExpertAction(result.queryId, result.suggestedExpert!.id);
                    setRouted(true);
                  })
                }
              >
                {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserCheck className="h-3.5 w-3.5" />}
                Route to {result.suggestedExpert.name}
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
