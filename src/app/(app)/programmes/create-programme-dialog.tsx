"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createProgrammeAction, type ActionState } from "./actions";
import { CRITICALITY_LABELS } from "@/lib/domain/labels";
import type { CriticalityLevel } from "@/lib/types/domain";

interface ReferenceOption {
  id: string;
  name: string;
}

export function CreateProgrammeDialog({
  businessAreas,
  sites,
  assets,
  systems,
  experts,
}: {
  businessAreas: ReferenceOption[];
  sites: ReferenceOption[];
  assets: ReferenceOption[];
  systems: ReferenceOption[];
  experts: (ReferenceOption & { job_title: string | null })[];
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState<ActionState, FormData>(createProgrammeAction, {});
  const [topics, setTopics] = useState<string[]>([]);
  const [topicInput, setTopicInput] = useState("");

  function addTopic() {
    const t = topicInput.trim();
    if (t && !topics.includes(t)) setTopics([...topics, t]);
    setTopicInput("");
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4" /> New programme
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Start a knowledge-capture programme</DialogTitle>
          <DialogDescription>
            Organise a set of expert interviews around a shared goal, deadline, and team of contributing experts.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="flex flex-col gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="name">Programme name</Label>
            <Input id="name" name="name" required />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" name="description" rows={2} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="businessObjective">Business objective</Label>
            <Textarea id="businessObjective" name="businessObjective" rows={2} placeholder="What outcome does this protect?" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="businessAreaId">Business area</Label>
              <NativeSelect id="businessAreaId" name="businessAreaId">
                <option value="">Not set</option>
                {businessAreas.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="siteId">Site</Label>
              <NativeSelect id="siteId" name="siteId">
                <option value="">Not set</option>
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </NativeSelect>
            </div>
          </div>

          <CheckboxGroup label="Related assets" name="relatedAssetIds" options={assets} />
          <CheckboxGroup label="Related systems" name="relatedSystemIds" options={systems} />
          <CheckboxGroup
            label="Experts"
            name="expertIds"
            options={experts.map((e) => ({ id: e.id, name: e.job_title ? `${e.name} — ${e.job_title}` : e.name }))}
          />

          <div className="grid gap-1.5">
            <Label htmlFor="topicInput">Topics to cover</Label>
            <div className="flex gap-2">
              <Input
                id="topicInput"
                value={topicInput}
                onChange={(e) => setTopicInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addTopic();
                  }
                }}
                placeholder="e.g. Cavitation warning signs"
              />
              <Button type="button" variant="outline" onClick={addTopic}>Add</Button>
            </div>
            {topics.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {topics.map((t) => (
                  <span key={t} className="flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs">
                    {t}
                    <input type="hidden" name="topics" value={t} />
                    <button type="button" onClick={() => setTopics(topics.filter((x) => x !== t))}>
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="priority">Priority</Label>
              <NativeSelect id="priority" name="priority" defaultValue="medium">
                {(Object.keys(CRITICALITY_LABELS) as CriticalityLevel[]).map((k) => (
                  <option key={k} value={k}>{CRITICALITY_LABELS[k]}</option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="startDate">Start date</Label>
              <Input id="startDate" name="startDate" type="date" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="targetCompletionDate">Target completion</Label>
              <Input id="targetCompletionDate" name="targetCompletionDate" type="date" />
            </div>
          </div>

          {state.error && <p className="text-sm text-destructive">{state.error}</p>}

          <DialogFooter>
            <SubmitButton />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function NativeSelect({ children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
    >
      {children}
    </select>
  );
}

function CheckboxGroup({ label, name, options }: { label: string; name: string; options: ReferenceOption[] }) {
  if (options.length === 0) return null;
  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      <div className="grid max-h-32 grid-cols-2 gap-1 overflow-y-auto rounded-md border border-input p-2 text-sm">
        {options.map((o) => (
          <label key={o.id} className="flex items-center gap-2">
            <input type="checkbox" name={name} value={o.id} className="h-3.5 w-3.5 rounded border-input" />
            {o.name}
          </label>
        ))}
      </div>
    </div>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Creating..." : "Create programme"}
    </Button>
  );
}
