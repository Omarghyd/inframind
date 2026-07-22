import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { getReferenceData } from "@/lib/db/reference-data";
import { hasPermission } from "@/lib/domain/permissions";
import { CRITICALITY_LABELS, FREQUENCY_LABELS, RISK_CAPTURE_STATUS_LABELS } from "@/lib/domain/labels";
import { RiskBadge } from "@/components/risk-badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/utils";
import { CreateRiskDialog } from "./create-risk-dialog";
import type { KnowledgeRisk } from "@/lib/types/domain";

export default async function RisksPage() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/org-setup");
  if (!hasPermission(ctx.role, "identify_knowledge_risks") && !hasPermission(ctx.role, "monitor_capture_progress")) {
    redirect("/dashboard");
  }

  const supabase = await createSupabaseServerClient();
  const [{ data: risks }, referenceData] = await Promise.all([
    supabase
      .from("knowledge_risks")
      .select("*")
      .eq("organisation_id", ctx.organisationId)
      .order("risk_score", { ascending: false }),
    getReferenceData(ctx.organisationId),
  ]);

  const businessAreaById = new Map(referenceData.businessAreas.map((b) => [b.id, b.name]));
  const expertById = new Map(referenceData.experts.map((e) => [e.id, e.name]));
  const canCreate = hasPermission(ctx.role, "identify_knowledge_risks");

  const list = (risks ?? []) as KnowledgeRisk[];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Knowledge risk register</h1>
          <p className="text-sm text-muted-foreground">
            Where operational knowledge is concentrated in too few people, ranked by urgency to preserve it.
          </p>
        </div>
        {canCreate && (
          <CreateRiskDialog
            businessAreas={referenceData.businessAreas}
            sites={referenceData.sites}
            assets={referenceData.assets}
            systems={referenceData.systems}
            experts={referenceData.experts}
          />
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          {list.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              No knowledge risks logged yet. {canCreate ? "Log the first one to start tracking capture priorities." : ""}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Knowledge area</TableHead>
                  <TableHead>Business area</TableHead>
                  <TableHead>Primary expert</TableHead>
                  <TableHead>Criticality</TableHead>
                  <TableHead>Experts</TableHead>
                  <TableHead>Frequency</TableHead>
                  <TableHead>Capture progress</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Departure</TableHead>
                  <TableHead>Rating</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((risk) => (
                  <TableRow key={risk.id} className="cursor-pointer">
                    <TableCell className="max-w-xs">
                      <Link href={`/risks/${risk.id}`} className="font-medium text-primary hover:underline">
                        {risk.knowledge_area}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {risk.business_area_id ? businessAreaById.get(risk.business_area_id) ?? "—" : "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {risk.primary_expert_id ? expertById.get(risk.primary_expert_id) ?? "—" : "—"}
                    </TableCell>
                    <TableCell>{CRITICALITY_LABELS[risk.operational_criticality]}</TableCell>
                    <TableCell>{risk.expert_count}</TableCell>
                    <TableCell className="text-muted-foreground">{FREQUENCY_LABELS[risk.frequency_of_use]}</TableCell>
                    <TableCell className="text-muted-foreground">{risk.capture_progress}%</TableCell>
                    <TableCell className="text-muted-foreground">
                      {RISK_CAPTURE_STATUS_LABELS[risk.validation_status]}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {risk.expected_departure_date ? formatDate(risk.expected_departure_date) : "—"}
                    </TableCell>
                    <TableCell>
                      <RiskBadge rating={risk.overall_risk_rating} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
