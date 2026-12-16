/** Character offsets delimiting a span within the original full text. */
export interface TextIndex {
  /** Exclusive end offset of the span, or 0 when the span was not found. */
  end: number;
  /** Start offset of the span, or -1 when the span was not found. */
  start: number;
}
