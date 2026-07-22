import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { hasPermission } from "@/lib/domain/permissions";
import { FEEDBACK_TYPE_LABELS, SENSITIVITY_LABELS, VALIDATION_STATUS_LABELS } from "@/lib/domain/labels";
import { KNOWLEDGE_TYPE_LABELS } from "@/lib/validation/enums";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/utils";
import {
  ApproveButton, CorrectRecordPanel, DisagreePanel, FeedbackForm, MarkOutdatedButton, ResolveDisagreementForm,
} from "./record-actions";
import type {
  KnowledgeDisagreement, KnowledgeFeedback, KnowledgeRecord, KnowledgeValidation, ValidationStatus,
} from "@/lib/types/domain";

const STATUS_VARIANT: Record<ValidationStatus, "outline" | "low" | "medium" | "high" | "critical"> = {
  draft: "outline",
  expert_approved: "medium",
  peer_validated: "medium",
  manager_approved: "low",
  superseded: "outline",
  archived: "outline",
};

const FIELD_LABELS: Record<string, string> = {
  process: "Process",
  supplier_contractor: "Supplier / contractor",
  operating_condition: "Operating condition",
  decision_logic: "Decision logic",
  warning_signs: "Warning signs",
  risks: "Risks",
  dependencies: "Dependencies",
  exceptions: "Exceptions",
  recommended_checks: "Recommended checks",
  related_incidents: "Related incidents",
  related_procedures: "Related procedures",
};

export default async function KnowledgeRecordPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/org-setup");

  const supabase = await createSupabaseServerClient();
  const { data: record } = await supabase
    .from("knowledge_records")
    .select("*")
    .eq("id", id)
    .eq("organisation_id", ctx.organisationId)
    .eq("is_deleted", false)
    .single();
  if (!record) notFound();
  const r = record as KnowledgeRecord;

  const [{ data: expert }, { data: validations }, { data: disagreements }, { data: feedback }] = await Promise.all([
    supabase.from("experts").select("name, job_title").eq("id", r.source_expert_id).single(),
    supabase.from("knowledge_validations").select("*").eq("knowledge_record_id", id).order("created_at", { ascending: false }),
    supabase.from("knowledge_disagreements").select("*").eq("knowledge_record_id", id).order("created_at", { ascending: false }),
    supabase.from("knowledge_feedback").select("*").eq("knowledge_record_id", id).order("created_at", { ascending: false }),
  ]);

  const validationList = (validations ?? []) as KnowledgeValidation[];
  const disagreementList = (disagreements ?? []) as KnowledgeDisagreement[];
  const feedbackList = (feedback ?? []) as KnowledgeFeedback[];

  const profileIds = [
    ...new Set([
      ...validationList.map((v) => v.validator_id),
      ...disagreementList.flatMap((d) => [d.raised_by, d.viewpoint_a_author, d.viewpoint_b_author].filter(Boolean) as string[]),
    ]),
  ];
  const { data: profiles } = profileIds.length
    ? await supabase.from("user_profiles").select("id, full_name").in("id", profileIds)
    : { data: [] };
  const nameById = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));

  const canApproveOwn = hasPermission(ctx.role, "approve_own_statements") && r.validation_status === "draft";
  const canManagerApprove = hasPermission(ctx.role, "approve_knowledge_records");
  const canEdit = hasPermission(ctx.role, "edit_extracted_knowledge") || canManagerApprove;
  const canFeedback = hasPermission(ctx.role, "submit_feedback");

  const isOverdue = r.review_due_date && new Date(r.review_due_date) <= new Date();
  const openDisagreements = disagreementList.filter((d) => d.status === "open");

  const fieldEntries = Object.entries(FIELD_LABELS).filter(([key]) => (r as unknown as Record<string, string | null>)[key]);

  return (
    <div className="flex flex-col gap-6">
      <Link href="/library" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to library
      </Link>

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">{r.title}</h1>
          <p className="text-sm text-muted-foreground">{r.short_summary}</p>
        </div>
        <Badge variant={STATUS_VARIANT[r.validation_status]}>{VALIDATION_STATUS_LABELS[r.validation_status]}</Badge>
      </div>

      {isOverdue && (
        <div className="flex items-center gap-2 rounded-md border border-risk-medium/30 bg-risk-medium/5 p-3 text-sm text-risk-medium">
          <AlertTriangle className="h-4 w-4" /> This record was flagged for review on {formatDate(r.review_due_date!)}.
        </div>
      )}
      {openDisagreements.length > 0 && (
        <div className="flex items-center gap-2 rounded-md border border-risk-high/30 bg-risk-high/5 p-3 text-sm text-risk-high">
          <AlertTriangle className="h-4 w-4" /> {openDisagreements.length} open disagreement
          {openDisagreements.length > 1 ? "s" : ""} on this record — see below.
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Detail</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 text-sm">
              <p className="whitespace-pre-wrap text-foreground">{r.detailed_explanation}</p>
              {fieldEntries.length > 0 && (
                <div className="grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-2">
                  {fieldEntries.map(([key, label]) => (
                    <div key={key}>
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
                      <p className="text-foreground">{(r as unknown as Record<string, string | null>)[key]}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {(canApproveOwn || canManagerApprove || canEdit) && (
            <Card>
              <CardHeader>
                <CardTitle>Review this record</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {canApproveOwn && <ApproveButton recordId={r.id} label="Approve my statement" />}
                {canManagerApprove && (
                  <ApproveButton
                    recordId={r.id}
                    label={r.validation_status === "peer_validated" ? "Approve as manager" : "Confirm / peer validate"}
                  />
                )}
                {canEdit && <CorrectRecordPanel recordId={r.id} currentText={r.detailed_explanation} />}
                {canEdit && <DisagreePanel recordId={r.id} />}
                {canManagerApprove && <MarkOutdatedButton recordId={r.id} />}
              </CardContent>
            </Card>
          )}

          {disagreementList.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Disagreements</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {disagreementList.map((d) => (
                  <div key={d.id} className="flex flex-col gap-2 rounded-md border border-border p-3 text-sm">
                    <div className="flex items-center justify-between">
                      <Badge variant={d.status === "open" ? "high" : "low"}>{d.status === "open" ? "Open" : "Resolved"}</Badge>
                      <span className="text-xs text-muted-foreground">{formatDate(d.created_at)}</span>
                    </div>
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Original — {d.viewpoint_a_author ? nameById.get(d.viewpoint_a_author) ?? "Unknown" : "Unknown"}
                      </p>
                      <p className="text-foreground">{d.viewpoint_a}</p>
                    </div>
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Disputed by {d.viewpoint_b_author ? nameById.get(d.viewpoint_b_author) ?? "Unknown" : "Unknown"}
                      </p>
                      <p className="text-foreground">{d.viewpoint_b}</p>
                    </div>
                    {d.status === "resolved" && d.resolution_notes && (
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Resolution</p>
                        <p className="text-foreground">{d.resolution_notes}</p>
                      </div>
                    )}
                    {d.status === "open" && canManagerApprove && (
                      <ResolveDisagreementForm disagreementId={d.id} recordId={r.id} />
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Feedback</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {feedbackList.length === 0 && <p className="text-sm text-muted-foreground">No feedback yet.</p>}
              {feedbackList.map((f) => (
                <div key={f.id} className="flex items-center justify-between rounded-md border border-border p-3 text-sm">
                  <div>
                    <Badge variant="outline">{FEEDBACK_TYPE_LABELS[f.feedback_type]}</Badge>
                    {f.comment && <p className="mt-1 text-foreground">{f.comment}</p>}
                  </div>
                  <span className="text-xs text-muted-foreground">{formatDate(f.created_at)}</span>
                </div>
              ))}
              {canFeedback && <FeedbackForm recordId={r.id} />}
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Source</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              <Field label="Expert" value={expert?.name} />
              <Field label="Role" value={expert?.job_title ?? undefined} />
              <Field label="Knowledge type" value={KNOWLEDGE_TYPE_LABELS[r.knowledge_type]} />
              <Field label="Confidence" value={r.confidence_level} />
              <Field label="Sensitivity" value={SENSITIVITY_LABELS[r.sensitivity_level]} />
              <Field label="Captured" value={formatDate(r.date_captured)} />
              <Field label="Last reviewed" value={r.last_reviewed ? formatDate(r.last_reviewed) : "Never"} />
              <Field label="Version" value={String(r.version)} />
              {r.source_interview_id && (
                <Link href={`/interviews/${r.source_interview_id}`} className="text-sm text-primary hover:underline">
                  View source interview
                </Link>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Validation history</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {validationList.length === 0 && <p className="text-sm text-muted-foreground">No validation activity yet.</p>}
              {validationList.map((v) => (
                <div key={v.id} className="flex flex-col gap-0.5 border-b border-border pb-2 text-sm last:border-0">
                  <div className="flex items-center justify-between">
                    <span className="font-medium capitalize text-foreground">{v.action.replaceAll("_", " ")}</span>
                    <span className="text-xs text-muted-foreground">{formatDate(v.created_at)}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">{nameById.get(v.validator_id) ?? "Unknown"}</span>
                  {v.comment && <p className="text-foreground">{v.comment}</p>}
                </div>
              ))}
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
