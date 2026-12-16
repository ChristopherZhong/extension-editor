import { Suggestion } from './suggestion.interface';

/** Result of checking a piece of text for grammar and spelling issues. */
export interface GrammarCheckResult {
  /** Corrections proposed for the checked text; empty when no issues were found. */
  suggestions: Suggestion[];
  /** Optional free-form summary accompanying the suggestions. */
  summary?: string;
}
