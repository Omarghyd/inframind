import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { getReferenceData } from "@/lib/db/reference-data";
import { hasPermission } from "@/lib/domain/permissions";
import { CRITICALITY_LABELS, PROGRAMME_STATUS_LABELS } from "@/lib/domain/labels";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { formatDate } from "@/lib/utils";
import { CreateProgrammeDialog } from "./create-programme-dialog";
import type { KnowledgeProgramme } from "@/lib/types/domain";

const STATUS_VARIANT: Record<string, "outline" | "low" | "medium" | "high" | "critical"> = {
  draft: "outline",
  active: "low",
  paused: "medium",
  awaiting_review: "medium",
  completed: "low",
  archived: "outline",
};

export default async function ProgrammesPage() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/org-setup");

  const supabase = await createSupabaseServerClient();
  const [{ data: programmes }, referenceData] = await Promise.all([
    supabase
      .from("knowledge_programmes")
      .select("*")
      .eq("organisation_id", ctx.organisationId)
      .order("created_at", { ascending: false }),
    getReferenceData(ctx.organisationId),
  ]);

  const businessAreaById = new Map(referenceData.businessAreas.map((b) => [b.id, b.name]));
  const canCreate = hasPermission(ctx.role, "create_programmes");
  const list = (programmes ?? []) as KnowledgeProgramme[];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Knowledge-capture programmes</h1>
          <p className="text-sm text-muted-foreground">
            Structured efforts to interview experts and turn what they know into validated, searchable knowledge.
          </p>
        </div>
        {canCreate && (
          <CreateProgrammeDialog
            businessAreas={referenceData.businessAreas}
            sites={referenceData.sites}
            assets={referenceData.assets}
            systems={referenceData.systems}
            experts={referenceData.experts}
          />
        )}
      </div>

      {list.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No programmes yet. {canCreate ? "Start one from a knowledge risk, or create one directly." : ""}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p) => (
            <Link key={p.id} href={`/programmes/${p.id}`}>
              <Card className="flex h-full flex-col transition-colors hover:border-primary/40">
                <CardContent className="flex flex-1 flex-col gap-3 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-foreground">{p.name}</h3>
                    <Badge variant={STATUS_VARIANT[p.status] ?? "outline"}>{PROGRAMME_STATUS_LABELS[p.status]}</Badge>
                  </div>
                  {p.description && <p className="line-clamp-2 text-sm text-muted-foreground">{p.description}</p>}
                  <div className="mt-auto flex flex-col gap-2">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Progress</span>
                      <span>{p.progress}%</span>
                    </div>
                    <Progress value={p.progress} />
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{p.business_area_id ? businessAreaById.get(p.business_area_id) ?? "—" : "—"}</span>
                      <span>{CRITICALITY_LABELS[p.priority]} priority</span>
                    </div>
                    {p.target_completion_date && (
                      <p className="text-xs text-muted-foreground">Target: {formatDate(p.target_completion_date)}</p>
                    )}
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
