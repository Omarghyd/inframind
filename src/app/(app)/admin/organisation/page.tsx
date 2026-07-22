import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { hasPermission } from "@/lib/domain/permissions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AddBusinessAreaForm, OrganisationSettingsForm } from "./organisation-client";

export default async function AdminOrganisationPage() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/org-setup");
  if (!hasPermission(ctx.role, "manage_organisation")) redirect("/dashboard");

  const supabase = await createSupabaseServerClient();
  const { data: businessAreas } = await supabase
    .from("business_areas")
    .select("id, name, description")
    .eq("organisation_id", ctx.organisationId)
    .order("name");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Organisation settings</h1>
        <p className="text-sm text-muted-foreground">These details help InfraMind tailor risk scoring and interviews to your organisation.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
        </CardHeader>
        <CardContent>
          <OrganisationSettingsForm organisation={ctx.organisation} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Business areas</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {(!businessAreas || businessAreas.length === 0) && (
            <p className="text-sm text-muted-foreground">No business areas defined yet.</p>
          )}
          {businessAreas?.map((b) => (
            <div key={b.id} className="rounded-md border border-border p-3 text-sm">
              <p className="font-medium text-foreground">{b.name}</p>
              {b.description && <p className="text-xs text-muted-foreground">{b.description}</p>}
            </div>
          ))}
          <AddBusinessAreaForm />
        </CardContent>
      </Card>
    </div>
  );
}
