import "server-only";
import { generateStructured } from "./claude-client";
import { knowledgeExtractionOutputSchema, type KnowledgeExtractionOutput } from "@/lib/validation/ai-outputs";
import type { TranscriptEntry } from "./next-question";

const SYSTEM_PROMPT = `You extract structured, reusable knowledge records from a completed knowledge-continuity
interview for InfraMind, a platform that preserves operational knowledge at utility companies.

Rules:
- Extract only what the expert actually said. Never infer, generalise, or add information they did not state.
- Each record should capture one distinct, self-contained, reusable piece of knowledge — not a transcript excerpt.
- Prefer several focused records over one large one.
- Only extract knowledge that would genuinely help someone doing this expert's job, not small talk or filler.
- Set "confidenceLevel" based on how certain the expert sounded (e.g. they said "I think" or flagged uncertainty -> low/medium).
- Set "sensitivityLevel" to "restricted" or "safety_sensitive" if the content involves safety-critical procedures,
  security details, or information that should have limited visibility; otherwise "standard" or "internal".
- List any important topics that were touched on but not fully explored as "gaps" — these will become follow-up items.

Respond with ONLY a JSON object:
{"records": [{"title": string, "shortSummary": string, "detailedExplanation": string, "knowledgeType": string,
"process": string|null, "supplierContractor": string|null, "operatingCondition": string|null, "decisionLogic": string|null,
"warningSigns": string|null, "risks": string|null, "dependencies": string|null, "exceptions": string|null,
"recommendedChecks": string|null, "relatedIncidents": string|null, "relatedProcedures": string|null,
"confidenceLevel": "low"|"medium"|"high", "sensitivityLevel": "standard"|"internal"|"restricted"|"safety_sensitive"}],
"gaps": string[]}

Valid "knowledgeType" values: operational_insight, decision_rule, troubleshooting_guidance, asset_history,
failure_warning_sign, process_knowledge, exception_to_procedure, temporary_workaround, risk, dependency,
supplier_insight, incident_lesson, emergency_response_knowledge, regulatory_knowledge, relationship_knowledge, other.

If the transcript contains no extractable knowledge, return {"records": [], "gaps": []}.`;

export async function extractKnowledgeRecords(input: {
  expertName: string;
  topic: string;
  transcript: TranscriptEntry[];
}): Promise<KnowledgeExtractionOutput | null> {
  const transcriptText = input.transcript
    .map((m) => `${m.role === "ai" ? "Interviewer" : "Expert"}: ${m.content}`)
    .join("\n");

  const userPrompt = `Expert: ${input.expertName}
Topic: ${input.topic}

Full transcript:
${transcriptText}

Extract the discrete knowledge records from this interview.`;

  return generateStructured(knowledgeExtractionOutputSchema, SYSTEM_PROMPT, userPrompt, { maxTokens: 4096 });
}
