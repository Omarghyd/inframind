import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { ZodType, ZodTypeDef } from "zod";
import { env } from "@/lib/env";

let client: Anthropic | null = null;

function getClient(): Anthropic {
  if (!client) client = new Anthropic({ apiKey: env.anthropicApiKey() });
  return client;
}

function extractText(message: Anthropic.Message): string {
  return message.content
    .filter((block): block is Anthropic.TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("\n");
}

function extractJson(text: string): unknown {
  // Claude is instructed to return JSON only, but strip any surrounding
  // markdown fences defensively in case it doesn't comply.
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  const candidate = fenced ? fenced[1] : text;
  return JSON.parse(candidate);
}

/**
 * Calls Claude and validates the JSON response against `schema`. On invalid
 * or unparsable output, retries exactly once with a corrective instruction
 * appended to the prompt. If the retry also fails validation, returns null
 * rather than persisting anything unvalidated — callers must treat a null
 * result as "safe fail, do not save" per the product's AI-output policy.
 */
export async function generateStructured<T>(
  schema: ZodType<T, ZodTypeDef, unknown>,
  systemPrompt: string,
  userPrompt: string,
  opts?: { maxTokens?: number }
): Promise<T | null> {
  const anthropic = getClient();
  const maxTokens = opts?.maxTokens ?? 1024;

  for (let attempt = 0; attempt < 2; attempt++) {
    const prompt =
      attempt === 0
        ? userPrompt
        : `${userPrompt}\n\nYour previous response was not valid JSON matching the required schema. Respond with ONLY a single valid JSON object and no other text.`;

    try {
      const message = await anthropic.messages.create({
        model: env.claudeModel(),
        max_tokens: maxTokens,
        system: systemPrompt,
        messages: [{ role: "user", content: prompt }],
      });

      const text = extractText(message);
      const json = extractJson(text);
      const parsed = schema.safeParse(json);
      if (parsed.success) return parsed.data;
    } catch {
      // JSON parse failure or API error — fall through to retry, or to the
      // final null return if this was already the retry attempt.
    }
  }

  return null;
}
