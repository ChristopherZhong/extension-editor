import { OriginalText } from './original-text.interface';
import { SuggestedText } from './suggested-text.interface';

/** A single grammar, spelling, style, or clarity correction proposed for a span of user text. */
export interface Suggestion {
  /** Category of the correction. */
  category: 'spelling' | 'grammar' | 'style' | 'clarity';
  /** Brief human-readable explanation of why the correction is recommended. */
  explanation: string;
  /** Unique identifier for this suggestion. */
  id: string;
  /** The flagged span of the original text being corrected. */
  original: OriginalText;
  /** The proposed replacement for the flagged span. */
  suggested: SuggestedText;
}
