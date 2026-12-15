import { parseSegment, readSegments, type Segment } from '@edigami/x12-core';

/**
 * Returns true when the text holds a transaction set 834 (Benefit Enrollment
 * and Maintenance): when its first `ST` has ST01 `834`.
 *
 * The text is either a whole interchange, read with the delimiters its ISA
 * declares (RFC 00003, decision 3), or a bare transaction set that starts
 * with `ST`, read with the default delimiters `~` and `*`. Reading stops at
 * the first `ST`. An interchange whose ISA can't be read, such as one with a
 * byte-order mark or of a version other than `00501`, is not recognized.
 */
export function isBenefitEnrollment(text: string): boolean {
  if (!text.startsWith('ISA')) {
    const first = text
      .split('~')
      .map((segment) => segment.trim())
      .find((segment) => segment.length > 0);
    return first !== undefined && isHeader834(parseSegment(first));
  }
  for (const item of readSegments([text])) {
    if (item.type === 'segment' && item.id === 'ST') return isHeader834(item);
  }
  return false;
}

const isHeader834 = (segment: Segment) =>
  segment.id === 'ST' && segment.elements[0] === '834';
