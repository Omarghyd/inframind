import "server-only";
import { generateStructured } from "./claude-client";
import { interviewSummaryOutputSchema, type InterviewSummaryOutput } from "@/lib/validation/ai-outputs";
import type { TranscriptEntry } from "./next-question";

const SYSTEM_PROMPT = `You summarise completed knowledge-continuity interviews for InfraMind, a platform that
preserves operational knowledge at utility companies.

Summarise only what the expert actually said — never infer or add information they did not state.
Respond with ONLY a JSON object:
{"summary": string, "keyPoints": string[], "followUpTopics": string[], "relatedExperts": string[]}

- "summary": a concise narrative summary of what was covered (2-4 sentences).
- "keyPoints": the distinct, concrete pieces of knowledge that emerged, one per item.
- "followUpTopics": anything the expert mentioned that deserves a dedicated follow-up interview or record.
- "relatedExperts": names of any other people the expert mentioned as holding related knowledge.`;

export async function summariseInterview(input: {
  expertName: string;
  topic: string;
  transcript: TranscriptEntry[];
}): Promise<InterviewSummaryOutput | null> {
  const transcriptText = input.transcript
    .map((m) => `${m.role === "ai" ? "Interviewer" : "Expert"}: ${m.content}`)
    .join("\n");

  const userPrompt = `Expert: ${input.expertName}
Topic: ${input.topic}

Full transcript:
${transcriptText}

Summarise this interview.`;

  return generateStructured(interviewSummaryOutputSchema, SYSTEM_PROMPT, userPrompt, { maxTokens: 1024 });
}
