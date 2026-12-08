/** One X12 segment: its ID, such as `ST`, and the elements that follow it. */
export interface Segment {
  readonly id: string;
  /** Elements after the ID; `elements[0]` is the segment's first element. */
  readonly elements: readonly string[];
}

/**
 * Splits raw X12 text into segments, dropping surrounding whitespace and
 * empty segments.
 */
export function splitSegments(text: string, terminator = "~"): string[] {
  return text
    .split(terminator)
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0);
}

/** Splits the text of one segment into its ID and elements. */
export function parseSegment(text: string, separator = "*"): Segment {
  const [id = "", ...elements] = text.split(separator);
  return { id, elements };
}
