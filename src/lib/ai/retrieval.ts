import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { embedQuery } from "./embeddings";
import type { KnowledgeRecord } from "@/lib/types/domain";

// Records must have passed at least one round of review before Ask InfraMind
// will ground an answer on them — raw, unreviewed drafts stay out of the
// retrieval pool even though they're visible in the Library to reviewers.
const RETRIEVABLE_STATUSES = ["expert_approved", "peer_validated", "manager_approved"] as const;

export interface RetrievedRecord extends KnowledgeRecord {
  expertName: string | null;
  similarity: number | null;
}

async function attachExpertNames(
  supabase: SupabaseClient,
  records: KnowledgeRecord[],
  similarityByRecordId: Map<string, number>
): Promise<RetrievedRecord[]> {
  const expertIds = [...new Set(records.map((r) => r.source_expert_id))];
  const { data: experts } = expertIds.length
    ? await supabase.from("experts").select("id, name").in("id", expertIds)
    : { data: [] };
  const nameById = new Map((experts ?? []).map((e) => [e.id, e.name as string]));

  return records.map((r) => ({
    ...r,
    expertName: nameById.get(r.source_expert_id) ?? null,
    similarity: similarityByRecordId.get(r.id) ?? null,
  }));
}

// Retrieves the records most relevant to a question, for grounding an Ask
// InfraMind answer. Prefers vector similarity search via Voyage embeddings;
// falls back to keyword search when Voyage isn't configured or the query
// couldn't be embedded, so the feature still works without that API key.
export async function retrieveRelevantRecords(
  supabase: SupabaseClient,
  organisationId: string,
  question: string,
  limit = 6
): Promise<RetrievedRecord[]> {
  const embedding = await embedQuery(question);

  if (embedding) {
    const admin = createSupabaseAdminClient();
    const { data: matches } = (await admin.rpc("match_knowledge_embeddings", {
      query_embedding: embedding,
      match_organisation_id: organisationId,
      match_count: limit,
    })) as { data: { knowledge_record_id: string; similarity: number }[] | null };

    if (matches && matches.length > 0) {
      const ids = matches.map((m) => m.knowledge_record_id);
      const similarityByRecordId = new Map<string, number>(matches.map((m) => [m.knowledge_record_id, m.similarity]));

      const { data: records } = await supabase
        .from("knowledge_records")
        .select("*")
        .in("id", ids)
        .eq("organisation_id", organisationId)
        .eq("is_deleted", false)
        .in("validation_status", RETRIEVABLE_STATUSES);

      if (records && records.length > 0) {
        const ordered = [...records].sort(
          (a, b) => (similarityByRecordId.get(b.id) ?? 0) - (similarityByRecordId.get(a.id) ?? 0)
        );
        return attachExpertNames(supabase, ordered as KnowledgeRecord[], similarityByRecordId);
      }
    }
  }

  const keywords = question
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 3)
    .slice(0, 6);

  if (keywords.length === 0) return [];

  const orFilter = keywords
    .map((k) => `title.ilike.%${k}%,short_summary.ilike.%${k}%,detailed_explanation.ilike.%${k}%`)
    .join(",");

  const { data: records } = await supabase
    .from("knowledge_records")
    .select("*")
    .eq("organisation_id", organisationId)
    .eq("is_deleted", false)
    .in("validation_status", RETRIEVABLE_STATUSES)
    .or(orFilter)
    .limit(limit);

  return attachExpertNames(supabase, (records ?? []) as KnowledgeRecord[], new Map());
}
