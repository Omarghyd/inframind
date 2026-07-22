import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/current-user";
import { getReferenceData } from "@/lib/db/reference-data";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { NewInterviewForm } from "./new-interview-form";

export default async function NewInterviewPage({
  searchParams,
}: {
  searchParams: Promise<{ expertId?: string; programmeId?: string }>;
}) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/org-setup");
  const params = await searchParams;

  const referenceData = await getReferenceData(ctx.organisationId);

  let programmeTopics: string[] = [];
  if (params.programmeId) {
    const supabase = await createSupabaseServerClient();
    const { data: topics } = await supabase
      .from("knowledge_topics")
      .select("title")
      .eq("programme_id", params.programmeId)
      .order("sequence_order");
    programmeTopics = (topics ?? []).map((t) => t.title);
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Schedule an expert interview</h1>
        <p className="text-sm text-muted-foreground">
          InfraMind will ask one question at a time, following a structured 15-stage interview designed to surface
          tacit knowledge that isn&apos;t written down anywhere.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Interview details</CardTitle>
          <CardDescription>Choose the expert and what you want to capture from them.</CardDescription>
        </CardHeader>
        <CardContent>
          <NewInterviewForm
            experts={referenceData.experts}
            defaultExpertId={params.expertId}
            defaultProgrammeId={params.programmeId}
            suggestedTopics={programmeTopics}
          />
        </CardContent>
      </Card>
    </div>
  );
}
