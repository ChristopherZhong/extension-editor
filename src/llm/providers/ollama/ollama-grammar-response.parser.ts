import { GrammarCheckResult } from '../../types/grammar-check-result.interface';
import { Suggestion } from '../../types/suggestion.interface';

const SUGGESTION_CATEGORIES: Suggestion['category'][] = ['clarity', 'grammar', 'spelling', 'style'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Parses and validates a raw Ollama grammar-check response.
 *
 * The model output is untrusted: every item is type-checked, and malformed
 * items are skipped individually instead of failing the whole response.
 * @param rawJson - The raw `response` string returned by Ollama.
 * @param originalFullText - The text that was checked, used to locate each suggestion.
 * @returns The valid suggestions found; empty when the response cannot be parsed.
 */
export function parseOllamaGrammarResponse(rawJson: string, originalFullText: string): GrammarCheckResult {
  try {
    const cleaned = rawJson.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsed: unknown = JSON.parse(cleaned);
    if (!isRecord(parsed) || !Array.isArray(parsed.suggestions)) {
      return { suggestions: [] };
    }

    const suggestions = parsed.suggestions
      .map((item, idx) => parseSuggestion(item, idx, originalFullText))
      .filter((suggestion): suggestion is Suggestion => suggestion !== undefined);
    return { suggestions };
  } catch (err) {
    console.warn('Failed to parse grammar response from Ollama:', rawJson, err);
    return { suggestions: [] };
  }
}

function parseSuggestion(item: unknown, idx: number, originalFullText: string): Suggestion | undefined {
  if (!isRecord(item)) return undefined;

  const originalText = isRecord(item.original) ? item.original.text : undefined;
  const suggestedText = isRecord(item.suggested) ? item.suggested.text : undefined;
  if (typeof originalText !== 'string' || originalText.length === 0) return undefined;
  if (typeof suggestedText !== 'string' || suggestedText.length === 0) return undefined;

  const start = originalFullText.indexOf(originalText);
  const end = start !== -1 ? start + originalText.length : 0;

  return {
    category: SUGGESTION_CATEGORIES.find((category) => category === item.category) ?? 'grammar',
    explanation: typeof item.explanation === 'string' && item.explanation ? item.explanation : 'Correction suggested',
    id: `sug-${Date.now()}-${idx}`,
    original: {
      index: {
        end,
        start
      },
      text: originalText
    },
    suggested: {
      text: suggestedText
    }
  };
}
