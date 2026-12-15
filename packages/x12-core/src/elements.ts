import type { X12Issue } from './issues.ts';
import type { PositionedSegment } from './reader.ts';
import type { ElementSpec, SegmentUse } from './spec.ts';

/**
 * A `CCYYMMDD` date, the `D8` format, as an ISO string such as
 * `2027-01-01`; `undefined` when the text isn't a real calendar date.
 */
export function toIsoDate(text: string): string | undefined {
  if (!/^\d{8}$/.test(text)) return undefined;
  const year = Number(text.slice(0, 4));
  const month = Number(text.slice(4, 6));
  const day = Number(text.slice(6));
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const last = days[month - 1];
  if (last === undefined || day < 1 || day > last) return undefined;
  return `${text.slice(0, 4)}-${text.slice(4, 6)}-${text.slice(6)}`;
}

/** Whether `text` is a date in `format`: `D8`, or `RD8` (`CCYYMMDD-CCYYMMDD`). */
function isDateIn(format: string, text: string): boolean {
  if (format === 'D8') return toIsoDate(text) !== undefined;
  const [start = '', end, ...rest] = text.split('-');
  return (
    rest.length === 0 &&
    end !== undefined &&
    toIsoDate(start) !== undefined &&
    toIsoDate(end) !== undefined
  );
}

/** Where a segment sits, for the issues {@link checkElements} reports. */
export interface ElementContext {
  /** The loop the segment is in. */
  readonly loop?: string;
  /** The segment's number inside its transaction set (ST is 1). */
  readonly transactionSetSegmentNumber?: number;
}

/**
 * Checks a segment's elements against the ones its use lists (RFC 00003,
 * decision 4): an `ID` element with a code list must hold one of its codes
 * (`invalid-code`), and a date must be a real calendar date
 * (`invalid-date`). A date is a `DT` element, or one whose
 * `formatQualifier` element says `D8` or `RD8`. An empty element, one the
 * use doesn't list, and a date in another format aren't checked.
 */
export function checkElements(
  segment: PositionedSegment,
  use: SegmentUse,
  context: ElementContext = {},
): X12Issue[] {
  const issues: X12Issue[] = [];
  for (const spec of use.elements ?? []) {
    const value = segment.elements[spec.position - 1] ?? '';
    if (value === '') continue;
    const issue = problemWith(segment, spec, value);
    if (issue === undefined) continue;
    const element = `${segment.id}${String(spec.position).padStart(2, '0')}`;
    issues.push({
      kind: issue.kind,
      severity: 'error',
      segment: segment.id,
      element,
      ...(context.loop === undefined ? {} : { loop: context.loop }),
      ...(issue.kind === 'invalid-code' ? { allowed: issue.allowed } : {}),
      actual: value,
      message: `${value} isn't a valid ${spec.description} (${element})${
        issue.kind === 'invalid-code'
          ? `; allowed: ${issue.allowed.join(', ')}`
          : ''
      }`,
      offset: elementOffset(segment, spec.position),
      segmentNumber: segment.segmentNumber,
      ...(context.transactionSetSegmentNumber === undefined
        ? {}
        : { transactionSetSegmentNumber: context.transactionSetSegmentNumber }),
    });
  }
  return issues;
}

type Problem =
  | { readonly kind: 'invalid-code'; readonly allowed: readonly string[] }
  | { readonly kind: 'invalid-date' };

function problemWith(
  segment: PositionedSegment,
  spec: ElementSpec,
  value: string,
): Problem | undefined {
  if (spec.type === 'ID' && spec.codes !== undefined) {
    return spec.codes.includes(value)
      ? undefined
      : { kind: 'invalid-code', allowed: spec.codes };
  }
  const format =
    spec.type === 'DT'
      ? 'D8'
      : spec.formatQualifier === undefined
        ? undefined
        : segment.elements[spec.formatQualifier - 1];
  if (format !== 'D8' && format !== 'RD8') return undefined;
  return isDateIn(format, value) ? undefined : { kind: 'invalid-date' };
}

/**
 * Where element `position` starts in the text: after the segment ID and one
 * separator per element, each a single character.
 */
export const elementOffset = (
  segment: PositionedSegment,
  position: number,
): number =>
  segment.elements
    .slice(0, position - 1)
    .reduce(
      (offset, element) => offset + element.length + 1,
      segment.offset + segment.id.length + 1,
    );
