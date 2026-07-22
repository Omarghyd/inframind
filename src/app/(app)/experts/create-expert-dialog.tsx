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
import { createExpertAction, type ActionState } from "./actions";

interface ReferenceOption {
  id: string;
  name: string;
}

export function CreateExpertDialog({
  businessAreas,
  sites,
}: {
  businessAreas: ReferenceOption[];
  sites: ReferenceOption[];
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState<ActionState, FormData>(createExpertAction, {});
  const [expertiseAreas, setExpertiseAreas] = useState<string[]>([]);
  const [areaInput, setAreaInput] = useState("");

  function addArea() {
    const a = areaInput.trim();
    if (a && !expertiseAreas.includes(a)) setExpertiseAreas([...expertiseAreas, a]);
    setAreaInput("");
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4" /> Add expert
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add a subject-matter expert</DialogTitle>
          <DialogDescription>Record who holds critical operational knowledge so it can be captured before it&apos;s lost.</DialogDescription>
        </DialogHeader>

        <form action={formAction} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="name">Full name</Label>
              <Input id="name" name="name" required />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="jobTitle">Job title</Label>
              <Input id="jobTitle" name="jobTitle" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="department">Department</Label>
              <Input id="department" name="department" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="region">Region</Label>
              <Input id="region" name="region" />
            </div>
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

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="yearsExperience">Years of experience</Label>
              <Input id="yearsExperience" name="yearsExperience" type="number" min={0} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="plannedDepartureDate">Planned departure date</Label>
              <Input id="plannedDepartureDate" name="plannedDepartureDate" type="date" />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="criticalResponsibilities">Critical responsibilities</Label>
            <Textarea id="criticalResponsibilities" name="criticalResponsibilities" rows={2} />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="areaInput">Expertise areas</Label>
            <div className="flex gap-2">
              <Input
                id="areaInput"
                value={areaInput}
                onChange={(e) => setAreaInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addArea();
                  }
                }}
                placeholder="e.g. Wastewater treatment process"
              />
              <Button type="button" variant="outline" onClick={addArea}>Add</Button>
            </div>
            {expertiseAreas.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {expertiseAreas.map((a) => (
                  <span key={a} className="flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs">
                    {a}
                    <input type="hidden" name="expertiseAreas" value={a} />
                    <button type="button" onClick={() => setExpertiseAreas(expertiseAreas.filter((x) => x !== a))}>
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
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

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Saving..." : "Add expert"}
    </Button>
  );
}
