"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UTILITY_TYPE_LABELS } from "@/lib/domain/labels";
import type { Organisation, UtilityType } from "@/lib/types/domain";
import { addBusinessAreaAction, updateOrganisationAction, type ActionState } from "./actions";

const UTILITY_TYPES = Object.keys(UTILITY_TYPE_LABELS) as UtilityType[];

export function OrganisationSettingsForm({ organisation }: { organisation: Organisation }) {
  const [state, formAction] = useActionState<ActionState, FormData>(updateOrganisationAction, {});

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="name">Organisation name</Label>
        <Input id="name" name="name" defaultValue={organisation.name} required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="utilityType">Utility type</Label>
        <select
          id="utilityType"
          name="utilityType"
          defaultValue={organisation.utility_type}
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {UTILITY_TYPES.map((t) => (
            <option key={t} value={t}>{UTILITY_TYPE_LABELS[t]}</option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="employeeCount">Number of employees</Label>
        <Input id="employeeCount" name="employeeCount" type="number" min={1} defaultValue={organisation.employee_count ?? undefined} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="operatingRegions">Operating regions (comma separated)</Label>
        <Input id="operatingRegions" name="operatingRegions" defaultValue={organisation.operating_regions.join(", ")} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="regulatoryEnvironment">Regulatory environment</Label>
        <Input id="regulatoryEnvironment" name="regulatoryEnvironment" defaultValue={organisation.regulatory_environment ?? undefined} />
      </div>
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      {state.success && <p className="text-sm text-risk-low">Organisation settings updated.</p>}
      <SubmitButton label="Save changes" />
    </form>
  );
}

export function AddBusinessAreaForm() {
  const [state, formAction] = useActionState<ActionState, FormData>(addBusinessAreaAction, {});
  return (
    <form action={formAction} className="flex items-start gap-2">
      <div className="flex-1">
        <Input name="name" placeholder="Add a business area..." required />
        {state.error && <p className="mt-1 text-xs text-destructive">{state.error}</p>}
      </div>
      <SubmitButton label="Add" />
    </form>
  );
}

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="sm" disabled={pending} className="w-fit">
      {pending ? "Saving…" : label}
    </Button>
  );
}
