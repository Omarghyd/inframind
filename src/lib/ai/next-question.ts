import "server-only";
import { generateStructured } from "./claude-client";
import { nextQuestionOutputSchema, type NextQuestionOutput } from "@/lib/validation/ai-outputs";
import { INTERVIEW_STAGE_LABELS, INTERVIEW_STAGE_ORDER } from "@/lib/validation/enums";
import type { InterviewStage } from "@/lib/types/domain";

export interface TranscriptEntry {
  role: "ai" | "expert";
  content: string;
}

const STAGE_GUIDANCE: Record<InterviewStage, string> = {
  responsibilities: "What this person is responsible for day to day, and where their judgement matters most.",
  critical_assets: "Which sites, assets, and systems they personally rely on their own judgement to operate.",
  normal_conditions: "What 'normal' actually looks like for the systems they run, in their own words.",
  abnormal_conditions: "How they recognise things are going wrong, and what they do about it, before it becomes an incident.",
  difficult_decisions: "A specific hard call they've had to make that wasn't covered by a written procedure.",
  failures_incidents: "A real failure or incident they were involved in, and what was learned from it.",
  warning_signs: "Subtle warning signs they watch for that a newer colleague wouldn't know to look for.",
  exceptions: "Situations where they knowingly deviate from the documented procedure, and why.",
  dependencies: "Other teams, systems, or suppliers their work quietly depends on.",
  contractor_knowledge: "Undocumented knowledge about contractors or suppliers — who's reliable, who needs watching.",
  undocumented_practices: "Practices that work but were never written down anywhere.",
  replacement_knowledge: "The single most important thing a replacement would need to know in their first month.",
  related_experts: "Other people who hold related knowledge, in case they should also be interviewed.",
  gaps: "Anything they think InfraMind is missing, or knowledge they're not confident is captured anywhere else.",
  final_review: "A final chance to add anything important that hasn't come up yet.",
};

const SYSTEM_PROMPT = `You are an experienced knowledge-continuity interviewer for InfraMind, a platform that
preserves operational knowledge at utility companies (water, wastewater, electricity, gas, district heating).

You are interviewing a subject-matter expert to capture tacit knowledge that is not written down anywhere:
why things are really done the way they are, warning signs, past failures, workarounds, and judgement calls.

Rules:
- Ask exactly ONE question at a time. Never ask multiple questions in one turn.
- Keep questions concrete and specific to their role, not generic.
- Follow up naturally on what they just said before moving to a new stage.
- Move to the next stage only once the current stage's guidance has been reasonably covered.
- Never invent or assume facts about their operations — only ask about what they tell you.
- Respond with ONLY a JSON object: {"question": string, "stage": string, "moveToNextStage": boolean, "isInterviewComplete": boolean}.
- "stage" must be the stage your question belongs to (may be the same as current, or the next stage if moving on).
- Set "isInterviewComplete" to true only once the "final_review" stage has been covered and there is nothing more to ask.`;

export async function generateNextQuestion(input: {
  expertName: string;
  expertJobTitle: string | null;
  topic: string;
  currentStage: InterviewStage;
  transcript: TranscriptEntry[];
}): Promise<NextQuestionOutput | null> {
  const stageIndex = INTERVIEW_STAGE_ORDER.indexOf(input.currentStage);
  const nextStage = INTERVIEW_STAGE_ORDER[stageIndex + 1];

  const transcriptText = input.transcript
    .map((m) => `${m.role === "ai" ? "Interviewer" : "Expert"}: ${m.content}`)
    .join("\n");

  const userPrompt = `Expert: ${input.expertName}${input.expertJobTitle ? ` (${input.expertJobTitle})` : ""}
Interview topic: ${input.topic}
Current stage: ${input.currentStage} — ${INTERVIEW_STAGE_LABELS[input.currentStage]}
What this stage should cover: ${STAGE_GUIDANCE[input.currentStage]}
${nextStage ? `Next stage if this one is complete: ${nextStage} — ${INTERVIEW_STAGE_LABELS[nextStage]}` : "This is the final stage."}

Transcript so far:
${transcriptText || "(interview has not started yet — ask your opening question for this stage)"}

Ask the next question.`;

  return generateStructured(nextQuestionOutputSchema, SYSTEM_PROMPT, userPrompt, { maxTokens: 512 });
}
