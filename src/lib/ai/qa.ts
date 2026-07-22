import "server-only";
import { generateStructured } from "./claude-client";
import { qaAnswerOutputSchema, type QaAnswerOutput } from "@/lib/validation/ai-outputs";
import type { RetrievedRecord } from "./retrieval";

const SYSTEM_PROMPT = `You are Ask InfraMind, a question-answering assistant for a utility company's operational
knowledge base. You answer ONLY using the knowledge records provided below — never from general knowledge,
assumptions, or anything not explicitly stated in them.

Rules:
- If the provided records answer the question, synthesise a clear, practical answer from them and set
  "hasApprovedAnswer" to true.
- If the records are insufficient, unrelated, or only partially cover the question, set "hasApprovedAnswer" to
  false, "answer" to null, and explain what's missing in "caveats" — do not guess or fill gaps with general knowledge.
- Set "confidenceLevel" by weighing the records' own confidence_level and validation_status: prefer "manager_approved"
  and "high" confidence records; lower your confidence if you're relying on "expert_approved" or "low"/"medium"
  confidence records.
- List the ids of every record you actually used in "usedRecordIds". Do not cite a record you didn't rely on.
- Use "caveats" for anything the asker should know even when you do have an answer (e.g. it's based on one expert's
  account, or the underlying record is overdue for review).

Respond with ONLY a JSON object:
{"hasApprovedAnswer": boolean, "answer": string|null, "confidenceLevel": "low"|"medium"|"high"|null,
"usedRecordIds": string[], "caveats": string|null}`;

function buildRecordContext(record: RetrievedRecord): string {
  return `Record ${record.id}
Title: ${record.title}
Summary: ${record.short_summary}
Detail: ${record.detailed_explanation}
Knowledge type: ${record.knowledge_type}
Confidence: ${record.confidence_level}
Validation status: ${record.validation_status}
Source expert: ${record.expertName ?? "Unknown"}
Last reviewed: ${record.last_reviewed ?? "Never"}`;
}

// Answers a question strictly from the retrieved records, never from Claude's
// general knowledge. Skips the API call entirely when nothing was retrieved —
// there's nothing groundable to ask about, so the safe-fail default applies
// without spending a request.
export async function answerQuestion(input: { question: string; records: RetrievedRecord[] }): Promise<QaAnswerOutput> {
  if (input.records.length === 0) {
    return {
      hasApprovedAnswer: false,
      answer: null,
      confidenceLevel: null,
      usedRecordIds: [],
      caveats: "No validated knowledge records were found on this topic.",
    };
  }

  const userPrompt = `Question: ${input.question}

Available knowledge records:
${input.records.map(buildRecordContext).join("\n\n")}

Answer the question using only the records above.`;

  const result = await generateStructured(qaAnswerOutputSchema, SYSTEM_PROMPT, userPrompt, { maxTokens: 1024 });

  return (
    result ?? {
      hasApprovedAnswer: false,
      answer: null,
      confidenceLevel: null,
      usedRecordIds: [],
      caveats: "The assistant could not generate an answer. Please try again or route this to an expert.",
    }
  );
}
