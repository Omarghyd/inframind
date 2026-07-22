import "server-only";
import { generateStructured } from "./claude-client";
import { gapDetectionOutputSchema, type GapDetectionOutput } from "@/lib/validation/ai-outputs";

const SYSTEM_PROMPT = `You review a knowledge-continuity programme at a utility company and identify topics that
still need to be captured from experts before the programme's scope is properly covered.

Rules:
- Base your judgement only on the programme's stated objective/scope and the topics already covered or
  in progress — don't invent gaps unrelated to the stated scope.
- Do not repeat a topic that's already listed as covered, in progress, or already flagged as a gap.
- Keep each gap topic short and specific (e.g. "Startup sequence for the standby generator" not "Generators").
- If the existing coverage already looks reasonably complete for the stated scope, return an empty "gaps" array
  rather than inventing marginal topics.

Respond with ONLY a JSON object:
{"gaps": [{"topic": string, "reason": string}]}`;

// Proactively suggests follow-up topics for a programme, distinct from the
// gaps surfaced automatically at the end of an individual interview — this
// looks across everything captured so far against the programme's stated
// scope, so a knowledge manager can run it any time, not just post-interview.
export async function detectKnowledgeGaps(input: {
  programmeName: string;
  scopeDescription: string;
  coveredTopics: string[];
  existingGapTopics: string[];
}): Promise<GapDetectionOutput | null> {
  const userPrompt = `Programme: ${input.programmeName}
Scope / objective: ${input.scopeDescription || "Not specified"}

Topics already covered or in progress:
${input.coveredTopics.length > 0 ? input.coveredTopics.map((t) => `- ${t}`).join("\n") : "(none yet)"}

Topics already flagged as gaps:
${input.existingGapTopics.length > 0 ? input.existingGapTopics.map((t) => `- ${t}`).join("\n") : "(none yet)"}

Identify any further topics that should be captured for this programme.`;

  return generateStructured(gapDetectionOutputSchema, SYSTEM_PROMPT, userPrompt, { maxTokens: 1024 });
}
