import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { getReferenceData } from "@/lib/db/reference-data";
import { hasPermission } from "@/lib/domain/permissions";
import { calculateKnowledgeRisk, RISK_WEIGHTS } from "@/lib/domain/risk-scoring";
import {
  CRITICALITY_LABELS, FREQUENCY_LABELS, IMPACT_LABELS, RISK_CAPTURE_STATUS_LABELS,
} from "@/lib/domain/labels";
import { RiskBadge } from "@/components/risk-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import { startProgrammeFromRiskAction } from "../actions";
import { StartProgrammeForm } from "./programme-form";
import type { KnowledgeRisk } from "@/lib/types/domain";

const BREAKDOWN_LABELS: Record<string, string> = {
  operationalCriticality: "Operational criticality",
  safetyImpact: "Safety impact",
  regulatoryImpact: "Regulatory impact",
  expertAvailability: "Expert availability",
  captureProgress: "Capture progress",
  validationStatus: "Validation status",
  departureUrgency: "Departure urgency",
  frequencyOfUse: "Frequency of use",
};

export default async function RiskDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/org-setup");

  const supabase = await createSupabaseServerClient();
  const [{ data: risk }, { data: existingProgramme }, referenceData] = await Promise.all([
    supabase.from("knowledge_risks").select("*").eq("id", id).eq("organisation_id", ctx.organisationId).single(),
    supabase
      .from("knowledge_programmes")
      .select("id, name, status")
      .eq("knowledge_risk_id", id)
      .eq("organisation_id", ctx.organisationId)
      .maybeSingle(),
    getReferenceData(ctx.organisationId),
  ]);

  if (!risk) notFound();
  const r = risk as KnowledgeRisk;

  const businessAreaById = new Map(referenceData.businessAreas.map((b) => [b.id, b.name]));
  const siteById = new Map(referenceData.sites.map((s) => [s.id, s.name]));
  const assetById = new Map(referenceData.assets.map((a) => [a.id, a.name]));
  const systemById = new Map(referenceData.systems.map((s) => [s.id, s.name]));
  const expertById = new Map(referenceData.experts.map((e) => [e.id, e.name]));

  const { breakdown } = calculateKnowledgeRisk({
    operationalCriticality: r.operational_criticality,
    safetyImpact: r.safety_impact,
    regulatoryImpact: r.regulatory_impact,
    expertCount: r.expert_count,
    captureProgress: r.capture_progress,
    validationStatus: r.validation_status,
    expectedDepartureDate: r.expected_departure_date,
    frequencyOfUse: r.frequency_of_use,
  });

  const canCreateProgramme = hasPermission(ctx.role, "create_programmes");
  const boundStartProgramme = startProgrammeFromRiskAction.bind(null, r.id);

  return (
    <div className="flex flex-col gap-6">
      <Link href="/risks" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to risk register
      </Link>

      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">{r.knowledge_area}</h1>
            <RiskBadge rating={r.overall_risk_rating} />
          </div>
          {r.description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{r.description}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Risk profile</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
              <Field label="Business area" value={r.business_area_id ? businessAreaById.get(r.business_area_id) : undefined} />
              <Field label="Operational criticality" value={CRITICALITY_LABELS[r.operational_criticality]} />
              <Field label="Safety impact" value={IMPACT_LABELS[r.safety_impact]} />
              <Field label="Regulatory impact" value={IMPACT_LABELS[r.regulatory_impact]} />
              <Field label="Frequency of use" value={FREQUENCY_LABELS[r.frequency_of_use]} />
              <Field label="People holding this knowledge" value={String(r.expert_count)} />
              <Field label="Capture progress" value={`${r.capture_progress}%`} />
              <Field label="Capture status" value={RISK_CAPTURE_STATUS_LABELS[r.validation_status]} />
              <Field label="Expected departure" value={r.expected_departure_date ? formatDate(r.expected_departure_date) : undefined} />
              <Field label="Last reviewed" value={r.last_review_date ? formatDate(r.last_review_date) : undefined} />
              <Field label="Logged" value={formatDate(r.created_at)} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Related sites, assets & experts</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 text-sm">
              <RelatedList label="Sites" ids={r.related_site_ids} lookup={siteById} />
              <RelatedList label="Assets" ids={r.related_asset_ids} lookup={assetById} />
              <RelatedList label="Systems" ids={r.related_system_ids} lookup={systemById} />
              <div>
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Experts</p>
                <div className="flex flex-wrap gap-1.5">
                  {r.primary_expert_id && (
                    <Badge variant="outline">{expertById.get(r.primary_expert_id) ?? "Unknown"} (primary)</Badge>
                  )}
                  {r.secondary_expert_ids.map((eid) => (
                    <Badge key={eid} variant="secondary">{expertById.get(eid) ?? "Unknown"}</Badge>
                  ))}
                  {!r.primary_expert_id && r.secondary_expert_ids.length === 0 && (
                    <span className="text-muted-foreground">No experts assigned yet.</span>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>How this score was calculated</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              <p className="mb-1 text-2xl font-semibold text-foreground">{r.risk_score}<span className="text-sm font-normal text-muted-foreground"> / 100</span></p>
              {Object.entries(breakdown).map(([key, value]) => (
                <div key={key} className="flex items-center justify-between text-muted-foreground">
                  <span>{BREAKDOWN_LABELS[key]}</span>
                  <span className="font-medium text-foreground">
                    {value} / {RISK_WEIGHTS[key as keyof typeof RISK_WEIGHTS]}
                  </span>
                </div>
              ))}
              <p className="mt-2 text-xs text-muted-foreground">
                Rules-based and fully transparent — no machine learning is used to calculate this score.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Knowledge-capture programme</CardTitle>
            </CardHeader>
            <CardContent>
              {existingProgramme ? (
                <div className="flex flex-col gap-2 text-sm">
                  <p className="text-muted-foreground">A programme has already been started for this risk.</p>
                  <Link href={`/programmes/${existingProgramme.id}`} className="font-medium text-primary hover:underline">
                    {existingProgramme.name} →
                  </Link>
                </div>
              ) : canCreateProgramme ? (
                <StartProgrammeForm action={boundStartProgramme} defaultName={`${r.knowledge_area} — knowledge transfer`} />
              ) : (
                <p className="text-sm text-muted-foreground">
                  You do not have permission to start a knowledge-capture programme.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-foreground">{value || "—"}</p>
    </div>
  );
}

function RelatedList({ label, ids, lookup }: { label: string; ids: string[]; lookup: Map<string, string> }) {
  return (
    <div>
      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      {ids.length === 0 ? (
        <span className="text-muted-foreground">None linked.</span>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {ids.map((id) => (
            <Badge key={id} variant="outline">{lookup.get(id) ?? "Unknown"}</Badge>
          ))}
        </div>
      )}
    </div>
  );
}
