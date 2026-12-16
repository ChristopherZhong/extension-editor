import { ToneType } from './tone-type';

/** Options controlling how a rewrite is performed. */
export interface RewriteOptions {
  /** Optional additional instruction appended to the rewrite goal. */
  customPrompt?: string;
  /** Optional tone to rewrite the text in; a general improvement pass is used when omitted. */
  tone?: ToneType;
}
