import "server-only";
import { env } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const VOYAGE_MODEL = "voyage-3";
const VOYAGE_URL = "https://api.voyageai.com/v1/embeddings";

async function embed(text: string, inputType: "document" | "query"): Promise<number[] | null> {
  const apiKey = env.voyageApiKey();
  if (!apiKey) return null;

  try {
    const res = await fetch(VOYAGE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ input: [text], model: VOYAGE_MODEL, input_type: inputType }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: { embedding: number[] }[] };
    const embedding = json.data?.[0]?.embedding;
    return Array.isArray(embedding) ? embedding : null;
  } catch {
    return null;
  }
}

export const embedDocument = (text: string) => embed(text, "document");
export const embedQuery = (text: string) => embed(text, "query");

function buildEmbeddingContent(record: { title: string; short_summary: string; detailed_explanation: string }): string {
  return `${record.title}\n\n${record.short_summary}\n\n${record.detailed_explanation}`;
}

// Re-indexes a knowledge record for vector retrieval. Safe to call
// repeatedly (e.g. after a correction) — replaces any existing embedding
// row for the record. No-ops silently if Voyage isn't configured, since
// retrieval.ts falls back to keyword search without embeddings present.
export async function indexKnowledgeRecord(record: {
  id: string;
  organisation_id: string;
  title: string;
  short_summary: string;
  detailed_explanation: string;
}): Promise<void> {
  const content = buildEmbeddingContent(record);
  const embedding = await embedDocument(content);
  if (!embedding) return;

  const admin = createSupabaseAdminClient();
  await admin.from("knowledge_embeddings").delete().eq("knowledge_record_id", record.id);
  await admin.from("knowledge_embeddings").insert({
    knowledge_record_id: record.id,
    organisation_id: record.organisation_id,
    content,
    embedding,
  });
}
