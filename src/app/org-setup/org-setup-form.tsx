"use client";

import { useActionState } from "react";
import Link from "next/link";
import { createOrganisationAction, type OrgSetupState } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const UTILITY_TYPES: { value: string; label: string }[] = [
  { value: "water", label: "Water" },
  { value: "wastewater", label: "Wastewater" },
  { value: "electricity", label: "Electricity" },
  { value: "gas", label: "Gas" },
  { value: "district_heating", label: "District heating" },
  { value: "multi_utility", label: "Multi-utility" },
  { value: "other_infrastructure", label: "Other infrastructure" },
];

const initialState: OrgSetupState = {};

export function OrgSetupForm() {
  const [state, formAction, isPending] = useActionState(createOrganisationAction, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="name">Organisation name</Label>
        <Input id="name" name="name" required placeholder="Northbridge Water" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="utilityType">Utility type</Label>
        <select
          id="utilityType"
          name="utilityType"
          defaultValue="water"
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          {UTILITY_TYPES.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="employeeCount">Number of employees</Label>
        <Input id="employeeCount" name="employeeCount" type="number" min={1} placeholder="850" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="operatingRegions">Operating regions (comma separated)</Label>
        <Input id="operatingRegions" name="operatingRegions" placeholder="North, East, Central" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="regulatoryEnvironment">Regulatory environment</Label>
        <Input id="regulatoryEnvironment" name="regulatoryEnvironment" placeholder="Ofwat / DWI regulated" />
      </div>
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" disabled={isPending} className="w-full">
        {isPending ? "Creating organisation…" : "Create organisation"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Joining an existing organisation?{" "}
        <Link href="/join" className="font-medium text-primary hover:underline">Enter your invitation code</Link>
      </p>
    </form>
  );
}
