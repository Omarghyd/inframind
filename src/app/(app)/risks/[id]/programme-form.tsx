"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ActionState } from "../actions";

export function StartProgrammeForm({
  action,
  defaultName,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  defaultName: string;
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(action, {});

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="grid gap-1.5">
        <Label htmlFor="name">Programme name</Label>
        <Input id="name" name="name" defaultValue={defaultName} required />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="description">Description</Label>
        <Textarea id="description" name="description" rows={2} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="businessObjective">Business objective</Label>
        <Textarea id="businessObjective" name="businessObjective" rows={2} placeholder="What outcome does capturing this knowledge protect?" />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="startDate">Start date</Label>
          <Input id="startDate" name="startDate" type="date" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="targetCompletionDate">Target completion date</Label>
          <Input id="targetCompletionDate" name="targetCompletionDate" type="date" />
        </div>
      </div>
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      <SubmitButton />
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Creating..." : "Start knowledge-capture programme"}
    </Button>
  );
}
