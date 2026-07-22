"use client";

import { useActionState, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addTopicAction, assignExpertToProgrammeAction, detectGapsAction, updateProgrammeStatusAction, type ActionState } from "../actions";
import { PROGRAMME_STATUS_LABELS } from "@/lib/domain/labels";
import type { ProgrammeStatus } from "@/lib/types/domain";

export function AddTopicForm({ programmeId }: { programmeId: string }) {
  const action = addTopicAction.bind(null, programmeId);
  const [state, formAction] = useActionState<ActionState, FormData>(action, {});
  return (
    <form action={formAction} className="flex items-start gap-2">
      <div className="flex-1">
        <Input name="title" placeholder="Add a topic to cover..." required />
        {state.error && <p className="mt-1 text-xs text-destructive">{state.error}</p>}
      </div>
      <SubmitButton label="Add" pendingLabel="Adding..." />
    </form>
  );
}

export function AssignExpertForm({
  programmeId,
  experts,
}: {
  programmeId: string;
  experts: { id: string; name: string; job_title: string | null }[];
}) {
  const action = assignExpertToProgrammeAction.bind(null, programmeId);
  const [state, formAction] = useActionState<ActionState, FormData>(action, {});
  if (experts.length === 0) return null;
  return (
    <form action={formAction} className="flex items-start gap-2">
      <div className="flex-1">
        <select
          name="expertId"
          required
          className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">Assign an expert...</option>
          {experts.map((e) => (
            <option key={e.id} value={e.id}>{e.name}{e.job_title ? ` — ${e.job_title}` : ""}</option>
          ))}
        </select>
        {state.error && <p className="mt-1 text-xs text-destructive">{state.error}</p>}
      </div>
      <SubmitButton label="Assign" pendingLabel="Assigning..." />
    </form>
  );
}

export function ProgrammeStatusForm({ programmeId, currentStatus }: { programmeId: string; currentStatus: ProgrammeStatus }) {
  const action = updateProgrammeStatusAction.bind(null, programmeId);
  const [, formAction] = useActionState<ActionState, FormData>(action, {});
  return (
    <form action={formAction} className="flex items-center gap-2">
      <select
        name="status"
        defaultValue={currentStatus}
        className="flex h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
      >
        {(Object.keys(PROGRAMME_STATUS_LABELS) as ProgrammeStatus[]).map((s) => (
          <option key={s} value={s}>{PROGRAMME_STATUS_LABELS[s]}</option>
        ))}
      </select>
      <SubmitButton label="Update status" pendingLabel="Updating..." />
    </form>
  );
}

export function DetectGapsButton({ programmeId }: { programmeId: string }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setMessage(null);
            const result = await detectGapsAction(programmeId);
            if (result.error) setMessage(result.error);
            else setMessage(result.gapsFound === 0 ? "No new gaps found." : `${result.gapsFound} new gap(s) identified.`);
          })
        }
      >
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
        Detect gaps
      </Button>
      {message && <p className="text-xs text-muted-foreground">{message}</p>}
    </div>
  );
}

function SubmitButton({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="sm" variant="outline" disabled={pending}>
      {pending ? pendingLabel : label}
    </Button>
  );
}
