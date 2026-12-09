import {
  parseWhatsAppCommandRuleBased,
  type ParsedWhatsAppCommand,
} from "@/server/nlp/rule-parser";
import { parseWhatsAppCommandWithGemini } from "@/server/nlp/gemini-parser";
import { isGeminiEnabled } from "@/lib/env";

/**
 * Primary NLP orchestrator:
 * 1. Executes deterministic zero-cost Indonesian rule-based parser first.
 * 2. If confidence is low/unknown and Gemini API is configured, enhances with validated Gemini output.
 * 3. Always falls back gracefully to rule-based result if Gemini is disabled or quota is exhausted.
 */
export async function parseIncomingWhatsAppCommand(
  rawMessage: string,
  options?: { timezone?: string | null; now?: Date }
): Promise<ParsedWhatsAppCommand> {
  const ruleResult = parseWhatsAppCommandRuleBased(rawMessage, options);

  if (ruleResult.confidence === "high" || !isGeminiEnabled()) {
    return ruleResult;
  }

  const geminiResult = await parseWhatsAppCommandWithGemini(rawMessage, options);
  return geminiResult ?? ruleResult;
}
