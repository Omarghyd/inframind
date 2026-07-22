"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createKnowledgeRiskAction, type ActionState } from "./actions";
import { CRITICALITY_LABELS, FREQUENCY_LABELS, IMPACT_LABELS } from "@/lib/domain/labels";
import type { CriticalityLevel, FrequencyLevel, ImpactLevel } from "@/lib/types/domain";

interface ReferenceOption {
  id: string;
  name: string;
}

interface Expert extends ReferenceOption {
  job_title: string | null;
}

export function CreateRiskDialog({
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
  experts: Expert[];
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState<ActionState, FormData>(createKnowledgeRiskAction, {});

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4" /> Log a knowledge risk
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Log a knowledge risk</DialogTitle>
          <DialogDescription>
            Capture where operational knowledge is concentrated in too few people, and how urgent it is to preserve.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="flex flex-col gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="knowledgeArea">Knowledge area</Label>
            <Input id="knowledgeArea" name="knowledgeArea" placeholder="e.g. Hillcrest pumping station cavitation control" required />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" name="description" rows={2} placeholder="Why does this knowledge matter, and why is it at risk?" />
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
              <Label htmlFor="primaryExpertId">Primary expert</Label>
              <NativeSelect id="primaryExpertId" name="primaryExpertId">
                <option value="">Not set</option>
                {experts.map((e) => (
                  <option key={e.id} value={e.id}>{e.name}{e.job_title ? ` — ${e.job_title}` : ""}</option>
                ))}
              </NativeSelect>
            </div>
          </div>

          <CheckboxGroup label="Related sites" name="relatedSiteIds" options={sites} />
          <CheckboxGroup label="Related assets" name="relatedAssetIds" options={assets} />
          <CheckboxGroup label="Related systems" name="relatedSystemIds" options={systems} />
          <CheckboxGroup
            label="Secondary experts (also hold this knowledge)"
            name="secondaryExpertIds"
            options={experts.map((e) => ({ id: e.id, name: e.name }))}
          />

          <div className="grid grid-cols-3 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="operationalCriticality">Operational criticality</Label>
              <NativeSelect id="operationalCriticality" name="operationalCriticality" defaultValue="medium">
                {(Object.keys(CRITICALITY_LABELS) as CriticalityLevel[]).map((k) => (
                  <option key={k} value={k}>{CRITICALITY_LABELS[k]}</option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="safetyImpact">Safety impact</Label>
              <NativeSelect id="safetyImpact" name="safetyImpact" defaultValue="low">
                {(Object.keys(IMPACT_LABELS) as ImpactLevel[]).map((k) => (
                  <option key={k} value={k}>{IMPACT_LABELS[k]}</option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="regulatoryImpact">Regulatory impact</Label>
              <NativeSelect id="regulatoryImpact" name="regulatoryImpact" defaultValue="low">
                {(Object.keys(IMPACT_LABELS) as ImpactLevel[]).map((k) => (
                  <option key={k} value={k}>{IMPACT_LABELS[k]}</option>
                ))}
              </NativeSelect>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="expertCount">People who hold this knowledge</Label>
              <Input id="expertCount" name="expertCount" type="number" min={0} defaultValue={1} required />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="frequencyOfUse">Frequency of use</Label>
              <NativeSelect id="frequencyOfUse" name="frequencyOfUse" defaultValue="occasional">
                {(Object.keys(FREQUENCY_LABELS) as FrequencyLevel[]).map((k) => (
                  <option key={k} value={k}>{FREQUENCY_LABELS[k]}</option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="expectedDepartureDate">Expected departure date</Label>
              <Input id="expectedDepartureDate" name="expectedDepartureDate" type="date" />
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
      {pending ? "Saving..." : "Log risk"}
    </Button>
  );
}
