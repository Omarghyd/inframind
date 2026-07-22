"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createInterviewSessionAction, type ActionState } from "../actions";

interface Expert {
  id: string;
  name: string;
  job_title: string | null;
}

export function NewInterviewForm({
  experts,
  defaultExpertId,
  defaultProgrammeId,
  suggestedTopics,
}: {
  experts: Expert[];
  defaultExpertId?: string;
  defaultProgrammeId?: string;
  suggestedTopics: string[];
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(createInterviewSessionAction, {});

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {defaultProgrammeId && <input type="hidden" name="programmeId" value={defaultProgrammeId} />}

      <div className="grid gap-1.5">
        <Label htmlFor="expertId">Expert</Label>
        <select
          id="expertId"
          name="expertId"
          defaultValue={defaultExpertId ?? ""}
          required
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
        >
          <option value="" disabled>Choose an expert...</option>
          {experts.map((e) => (
            <option key={e.id} value={e.id}>{e.name}{e.job_title ? ` — ${e.job_title}` : ""}</option>
          ))}
        </select>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="topic">Interview topic</Label>
        <Input id="topic" name="topic" list="suggested-topics" placeholder="e.g. Hillcrest pumping station operations" required />
        {suggestedTopics.length > 0 && (
          <datalist id="suggested-topics">
            {suggestedTopics.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        )}
      </div>

      {state.error && <p className="text-sm text-destructive">{state.error}</p>}

      <SubmitButton />
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="w-full">
      {pending ? "Scheduling..." : "Schedule interview"}
    </Button>
  );
}
