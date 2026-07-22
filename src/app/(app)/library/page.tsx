import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { getReferenceData } from "@/lib/db/reference-data";
import { hasPermission } from "@/lib/domain/permissions";
import { VALIDATION_STATUS_LABELS } from "@/lib/domain/labels";
import { KNOWLEDGE_TYPE_LABELS } from "@/lib/validation/enums";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import type { KnowledgeRecord, ValidationStatus } from "@/lib/types/domain";

const STATUS_VARIANT: Record<ValidationStatus, "outline" | "low" | "medium" | "high" | "critical"> = {
  draft: "outline",
  expert_approved: "medium",
  peer_validated: "medium",
  manager_approved: "low",
  superseded: "outline",
  archived: "outline",
};

const CONFIDENCE_VARIANT: Record<string, "low" | "medium" | "high"> = { low: "low", medium: "medium", high: "high" };

export default async function LibraryPage() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/org-setup");

  const supabase = await createSupabaseServerClient();
  const canSeeDrafts = hasPermission(ctx.role, "approve_knowledge_records") || hasPermission(ctx.role, "edit_extracted_knowledge");

  let query = supabase
    .from("knowledge_records")
    .select("*")
    .eq("organisation_id", ctx.organisationId)
    .eq("is_deleted", false)
    .order("created_at", { ascending: false });
  if (!canSeeDrafts) query = query.in("validation_status", ["peer_validated", "manager_approved"]);

  const [{ data: records }, referenceData] = await Promise.all([query, getReferenceData(ctx.organisationId)]);
  const expertById = new Map(referenceData.experts.map((e) => [e.id, e.name]));
  const list = (records ?? []) as KnowledgeRecord[];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Knowledge library</h1>
        <p className="text-sm text-muted-foreground">
          Structured, sourced knowledge captured from expert interviews — every record traces back to who said it and when.
        </p>
      </div>

      {list.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No knowledge records yet. Records appear here once an expert interview is completed.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((r) => (
            <Link key={r.id} href={`/library/${r.id}`}>
              <Card className="flex h-full flex-col transition-colors hover:border-primary/40">
                <CardContent className="flex flex-1 flex-col gap-2 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-foreground">{r.title}</h3>
                    <Badge variant={STATUS_VARIANT[r.validation_status]}>{VALIDATION_STATUS_LABELS[r.validation_status]}</Badge>
                  </div>
                  <p className="line-clamp-2 text-sm text-muted-foreground">{r.short_summary}</p>
                  <div className="mt-auto flex flex-col gap-2 pt-2">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{KNOWLEDGE_TYPE_LABELS[r.knowledge_type]}</span>
                      <Badge variant={CONFIDENCE_VARIANT[r.confidence_level]}>{r.confidence_level} confidence</Badge>
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{expertById.get(r.source_expert_id) ?? "Unknown expert"}</span>
                      <span>{formatDate(r.date_captured)}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
