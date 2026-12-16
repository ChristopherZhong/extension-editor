import { TextIndex } from './text-index.interface';

/** The flagged span of original user text that a suggestion applies to. */
export interface OriginalText {
  /** Character offsets of `text` within the original full text. */
  index: TextIndex;
  /** Exact substring of the original text that should be replaced. */
  text: string;
}
