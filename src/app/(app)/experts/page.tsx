import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { getReferenceData } from "@/lib/db/reference-data";
import { hasPermission } from "@/lib/domain/permissions";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { formatDate, monthsUntil } from "@/lib/utils";
import { CreateExpertDialog } from "./create-expert-dialog";
import type { Expert } from "@/lib/types/domain";

function initials(name: string) {
  return name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}

export default async function ExpertsPage() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/org-setup");

  const supabase = await createSupabaseServerClient();
  const [{ data: experts }, referenceData] = await Promise.all([
    supabase.from("experts").select("*").eq("organisation_id", ctx.organisationId).order("name"),
    getReferenceData(ctx.organisationId),
  ]);

  const canCreate = hasPermission(ctx.role, "assign_experts");
  const list = (experts ?? []) as Expert[];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Experts</h1>
          <p className="text-sm text-muted-foreground">People who hold operational knowledge critical to running your utility.</p>
        </div>
        {canCreate && <CreateExpertDialog businessAreas={referenceData.businessAreas} sites={referenceData.sites} />}
      </div>

      {list.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">No experts recorded yet.</CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((e) => {
            const months = monthsUntil(e.planned_departure_date);
            return (
              <Link key={e.id} href={`/experts/${e.id}`}>
                <Card className="h-full transition-colors hover:border-primary/40">
                  <CardContent className="flex flex-col gap-3 p-5">
                    <div className="flex items-center gap-3">
                      <Avatar>
                        <AvatarFallback>{initials(e.name)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium text-foreground">{e.name}</p>
                        <p className="text-xs text-muted-foreground">{e.job_title ?? "—"}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {e.years_experience !== null && <span>{e.years_experience} yrs experience</span>}
                      {e.knowledge_records_created > 0 && <span>· {e.knowledge_records_created} records</span>}
                    </div>
                    {e.planned_departure_date && (
                      <Badge variant={months !== null && months <= 6 ? "critical" : "outline"} className="w-fit">
                        Leaving {formatDate(e.planned_departure_date)}
                      </Badge>
                    )}
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
