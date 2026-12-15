/** One X12 segment: its ID, such as `ST`, and the elements that follow it. */
export interface Segment {
  /** The segment ID, such as `ST`. */
  readonly id: string;
  /** Elements after the ID; `elements[0]` is the segment's first element. */
  readonly elements: readonly string[];
}

/** Splits the text of one segment into its ID and elements. */
export function parseSegment(text: string, separator = '*'): Segment {
  const [id = '', ...elements] = text.split(separator);
  return { id, elements };
}
