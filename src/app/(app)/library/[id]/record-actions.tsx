"use client";

import { useActionState, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { Check, Loader2, MessageSquareWarning, Pencil, ShieldQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { FEEDBACK_TYPE_LABELS } from "@/lib/domain/labels";
import type { FeedbackType } from "@/lib/types/domain";
import {
  approveRecordAction, correctRecordAction, disagreeAction, markOutdatedAction,
  resolveDisagreementAction, submitFeedbackAction, type ActionState,
} from "../actions";

export function ApproveButton({ recordId, label }: { recordId: string; label: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-1">
      <Button
        type="button"
        size="sm"
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const result = await approveRecordAction(recordId);
            if (result.error) setError(result.error);
            else router.refresh();
          })
        }
        disabled={pending}
      >
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
        {label}
      </Button>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

export function MarkOutdatedButton({ recordId }: { recordId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={() =>
        startTransition(async () => {
          await markOutdatedAction(recordId);
          router.refresh();
        })
      }
      disabled={pending}
    >
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MessageSquareWarning className="h-3.5 w-3.5" />}
      Flag for review
    </Button>
  );
}

export function CorrectRecordPanel({ recordId, currentText }: { recordId: string; currentText: string }) {
  const [open, setOpen] = useState(false);
  const action = correctRecordAction.bind(null, recordId);
  const [state, formAction] = useActionState<ActionState, FormData>(action, {});

  if (!open) {
    return (
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
        <Pencil className="h-3.5 w-3.5" /> Correct
      </Button>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-2 rounded-md border border-border p-3">
      <Label htmlFor="detailedExplanation">Corrected explanation</Label>
      <Textarea id="detailedExplanation" name="detailedExplanation" defaultValue={currentText} rows={4} required />
      <Label htmlFor="comment">Reason for correction (optional)</Label>
      <Textarea id="comment" name="comment" rows={2} />
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      <div className="flex gap-2">
        <SubmitButton label="Save correction" />
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
      <p className="text-xs text-muted-foreground">Saving a correction returns this record to draft for re-approval.</p>
    </form>
  );
}

export function DisagreePanel({ recordId }: { recordId: string }) {
  const [open, setOpen] = useState(false);
  const action = disagreeAction.bind(null, recordId);
  const [state, formAction] = useActionState<ActionState, FormData>(action, {});

  if (!open) {
    return (
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
        <ShieldQuestion className="h-3.5 w-3.5" /> Disagree
      </Button>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-2 rounded-md border border-border p-3">
      <Label htmlFor="viewpointB">Your viewpoint</Label>
      <Textarea id="viewpointB" name="viewpointB" rows={3} placeholder="What do you believe is different or missing?" required />
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      <div className="flex gap-2">
        <SubmitButton label="Submit disagreement" />
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Both viewpoints stay visible on this record until a reviewer resolves the disagreement.
      </p>
    </form>
  );
}

export function ResolveDisagreementForm({ disagreementId, recordId }: { disagreementId: string; recordId: string }) {
  const action = resolveDisagreementAction.bind(null, disagreementId, recordId);
  const [state, formAction] = useActionState<ActionState, FormData>(action, {});

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <Textarea name="resolutionNotes" rows={2} placeholder="How was this disagreement resolved?" required />
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      <SubmitButton label="Resolve disagreement" />
    </form>
  );
}

const FEEDBACK_TYPES = Object.keys(FEEDBACK_TYPE_LABELS) as FeedbackType[];

export function FeedbackForm({ recordId }: { recordId: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  if (submitted) return <p className="text-sm text-muted-foreground">Thanks — your feedback has been recorded.</p>;

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        setError(null);
        startTransition(async () => {
          const result = await submitFeedbackAction(recordId, {}, formData);
          if (result.error) setError(result.error);
          else setSubmitted(true);
        });
      }}
    >
      <div className="flex flex-wrap gap-2">
        {FEEDBACK_TYPES.map((t) => (
          <label key={t} className="flex items-center gap-1.5 text-sm text-foreground">
            <input type="radio" name="feedbackType" value={t} required className="accent-primary" />
            {FEEDBACK_TYPE_LABELS[t]}
          </label>
        ))}
      </div>
      <Textarea name="comment" rows={2} placeholder="Optional comment" />
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" size="sm" disabled={pending} className="w-fit">
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
        Submit feedback
      </Button>
    </form>
  );
}

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="sm" disabled={pending} className="w-fit">
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
      {label}
    </Button>
  );
}
