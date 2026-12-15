import { elementOffset } from './elements.ts';
import type { IssueKind, ParseResult, X12Issue } from './issues.ts';
import type { PositionedSegment } from './reader.ts';

/**
 * Describes one kind of envelope: the segment that opens it, the segment that
 * closes it and the envelope it sits in. New kinds are added by declaring
 * another spec and passing it to {@link parseEnvelopes}.
 */
export interface EnvelopeSpec {
  /** The envelope's name, used in messages; the standard envelopes use X12's terms, such as `functional-group`. */
  readonly name: string;
  /** ID of the segment that opens the envelope. */
  readonly opener: string;
  /** ID of the segment that closes the envelope; absent when the opener stands alone. */
  readonly closer?: string;
  /** Name of the envelope this one sits directly inside; absent for the outermost one. */
  readonly within?: string;
  /**
   * The closer's element that counts what the envelope holds: every segment
   * from opener to closer, both included, or the envelopes of one name
   * directly inside it. Absent when nothing is counted.
   */
  readonly count?: {
    /** The element's position in the closer, from 1. */
    readonly element: number;
    readonly of: 'segments' | { readonly envelope: string };
    readonly kind: IssueKind;
  };
  /**
   * The control number the closer repeats from the opener. Absent when
   * there is none.
   */
  readonly controlNumber?: {
    /** The element's position in the opener, from 1. */
    readonly opener: number;
    /** The element's position in the closer, from 1. */
    readonly closer: number;
    readonly kind: IssueKind;
  };
}

/** An envelope found in a stream of segments. */
export interface Envelope {
  /** The spec the opener matched, such as {@link interchangeEnvelope}. */
  readonly spec: EnvelopeSpec;
  /** The segment that opens it, such as `ISA`. */
  readonly opener: PositionedSegment;
  /**
   * Absent for envelopes whose spec has no closer, and for one the text never
   * closes, which is reported as an issue.
   */
  readonly closer?: PositionedSegment;
  /** Nested envelopes and plain segments, in order. */
  readonly content: readonly (Envelope | PositionedSegment)[];
}

/** `ISA` … `IEA`: the outermost envelope, holding functional groups and interchange acknowledgments. */
export const interchangeEnvelope: EnvelopeSpec = {
  name: 'interchange',
  opener: 'ISA',
  closer: 'IEA',
  count: {
    element: 1,
    of: { envelope: 'functional-group' },
    kind: 'iea-count-mismatch',
  },
  controlNumber: {
    opener: 13,
    closer: 2,
    kind: 'interchange-control-number-mismatch',
  },
};

/** `GS` … `GE`: transaction sets of the same functional kind. */
export const functionalGroupEnvelope: EnvelopeSpec = {
  name: 'functional-group',
  opener: 'GS',
  closer: 'GE',
  within: 'interchange',
  count: {
    element: 1,
    of: { envelope: 'transaction-set' },
    kind: 'ge-count-mismatch',
  },
  controlNumber: {
    opener: 6,
    closer: 2,
    kind: 'group-control-number-mismatch',
  },
};

/** `ST` … `SE`: the body of one transaction set. */
export const transactionSetEnvelope: EnvelopeSpec = {
  name: 'transaction-set',
  opener: 'ST',
  closer: 'SE',
  within: 'functional-group',
  count: { element: 1, of: 'segments', kind: 'se-count-mismatch' },
  controlNumber: {
    opener: 2,
    closer: 2,
    kind: 'transaction-control-number-mismatch',
  },
};

/**
 * `TA1`: acknowledges an interchange; stands alone with no functional group
 * or transaction set around it.
 */
export const interchangeAcknowledgmentEnvelope: EnvelopeSpec = {
  name: 'interchange-acknowledgment',
  opener: 'TA1',
  within: 'interchange',
};

/** The envelopes every X12 interchange uses. */
export const standardEnvelopeSpecs: readonly EnvelopeSpec[] = [
  interchangeEnvelope,
  functionalGroupEnvelope,
  transactionSetEnvelope,
  interchangeAcknowledgmentEnvelope,
];

interface DraftEnvelope {
  spec: EnvelopeSpec;
  opener: PositionedSegment;
  closer?: PositionedSegment;
  content: (DraftEnvelope | PositionedSegment)[];
}

/**
 * Groups segments, as {@link readSegments} yields them, into nested
 * envelopes, and checks each one's count and control number when its own
 * closer closes it.
 *
 * Faults are issues, not exceptions (RFC 00003, decision 5), and each one
 * gives one issue:
 *
 * - `unknown-segment` for an envelope that opens in the wrong place, a closer
 *   out of order and a segment outside every envelope. Its `allowed` lists
 *   the envelope segments allowed there. Reading goes on: the envelope still
 *   opens where it is found, and a closer out of order closes the envelope it
 *   belongs to and every envelope open inside it.
 * - the spec's count kind, such as `se-count-mismatch`, when the closer's
 *   count isn't what the envelope holds, and its control-number kind, such
 *   as `interchange-control-number-mismatch`, when the closer doesn't repeat
 *   the opener's. `expected` is the right value, `actual` what the closer
 *   has: a count as a number when it is one. Not checked for an envelope a
 *   closer out of order closes, already reported once.
 * - `truncated` when the segments end with an envelope still open, given once
 *   for the outermost one, at `textLength`: the text's length, which the
 *   segments can't tell past a final line break. It defaults to where the
 *   last segment ends.
 *
 * A segment outside every envelope is left out of `value`.
 */
export function parseEnvelopes(
  segments: Iterable<PositionedSegment>,
  specs: readonly EnvelopeSpec[] = standardEnvelopeSpecs,
  textLength?: number,
): ParseResult<Envelope[]> {
  const byOpener = new Map(specs.map((spec) => [spec.opener, spec]));
  const closers = new Set(specs.flatMap((spec) => spec.closer ?? []));
  const roots: DraftEnvelope[] = [];
  const open: DraftEnvelope[] = [];
  const issues: X12Issue[] = [];
  let last: PositionedSegment | undefined;

  /** The envelope segments allowed directly inside `current`. */
  const allowedIn = (current: DraftEnvelope | undefined) => [
    ...specs
      .filter((spec) => spec.within === current?.spec.name)
      .map((spec) => spec.opener),
    ...(current?.spec.closer === undefined ? [] : [current.spec.closer]),
  ];

  const misplaced = (
    segment: PositionedSegment,
    current: DraftEnvelope | undefined,
    message: string,
  ) => {
    issues.push({
      kind: 'unknown-segment',
      severity: 'error',
      segment: segment.id,
      allowed: allowedIn(current),
      actual: segment.id,
      message,
      offset: segment.offset,
      segmentNumber: segment.segmentNumber,
    });
  };

  for (const segment of segments) {
    last = segment;
    const current = open.at(-1);
    const spec = byOpener.get(segment.id);

    if (spec) {
      if (spec.within !== current?.spec.name) {
        misplaced(
          segment,
          current,
          `${segment.id} must sit ${spec.within ? `inside ${spec.within}` : 'at the top level'}, found ${current ? `inside ${current.spec.name}` : 'at the top level'}`,
        );
      }
      const envelope: DraftEnvelope = { spec, opener: segment, content: [] };
      (current?.content ?? roots).push(envelope);
      if (spec.closer) open.push(envelope);
    } else if (current?.spec.closer === segment.id) {
      current.closer = segment;
      open.pop();
      issues.push(...checkCounts(current, segment));
    } else if (closers.has(segment.id)) {
      misplaced(
        segment,
        current,
        `${segment.id} doesn't close ${current ? current.spec.name : 'anything'}`,
      );
      if (!closeOuter(open, segment)) current?.content.push(segment);
    } else if (current) {
      current.content.push(segment);
    } else {
      misplaced(segment, current, `${segment.id} sits outside every envelope`);
    }
  }

  const [outermost] = open;
  if (outermost?.spec.closer !== undefined && last !== undefined) {
    const end = textLength ?? endOf(last);
    issues.push({
      kind: 'truncated',
      severity: 'error',
      segment: outermost.spec.closer,
      actual: end,
      message: `The text ends before ${outermost.spec.closer}: ${outermost.spec.name} is still open`,
      offset: end,
      segmentNumber: last.segmentNumber + 1,
    });
  }
  return { value: roots, issues };
}

/** The issues of `envelope`'s count and control number, as its spec sets them. */
function checkCounts(
  envelope: DraftEnvelope,
  closer: PositionedSegment,
): X12Issue[] {
  const { count, controlNumber, closer: closerId = '' } = envelope.spec;
  const issues: X12Issue[] = [];
  const issue = (
    kind: IssueKind,
    position: number,
    expected: string | number,
    actual: string | number,
    message: string,
  ) =>
    issues.push({
      kind,
      severity: 'error',
      segment: closerId,
      element: `${closerId}${String(position).padStart(2, '0')}`,
      expected,
      actual,
      message,
      offset: elementOffset(closer, position),
      segmentNumber: closer.segmentNumber,
    });

  if (count) {
    const written = closer.elements[count.element - 1] ?? '';
    const actual = /^\d+$/.test(written) ? Number(written) : written;
    const expected =
      count.of === 'segments'
        ? segmentsIn(envelope)
        : envelope.content.filter(
            (item) =>
              'spec' in item &&
              typeof count.of === 'object' &&
              item.spec.name === count.of.envelope,
          ).length;
    if (actual !== expected) {
      issue(
        count.kind,
        count.element,
        expected,
        actual,
        `${closerId} says ${envelope.spec.name} holds ${written || 'nothing'}, but it holds ${expected}`,
      );
    }
  }
  if (controlNumber) {
    const expected = envelope.opener.elements[controlNumber.opener - 1] ?? '';
    const actual = closer.elements[controlNumber.closer - 1] ?? '';
    if (actual !== expected) {
      issue(
        controlNumber.kind,
        controlNumber.closer,
        expected,
        actual,
        `${closerId} repeats control number ${actual || 'nothing'}, but ${envelope.opener.id} has ${expected || 'nothing'}`,
      );
    }
  }
  return issues;
}

/** How many segments `envelope` holds, its opener and closer included. */
function segmentsIn(envelope: DraftEnvelope): number {
  return envelope.content.reduce(
    (total, item) => total + ('spec' in item ? segmentsIn(item) : 1),
    envelope.closer ? 2 : 1,
  );
}

/**
 * Closes, with `closer`, the innermost open envelope it belongs to, leaving
 * the envelopes open inside that one without a closer. Returns whether one
 * was found.
 */
function closeOuter(open: DraftEnvelope[], closer: PositionedSegment) {
  for (let depth = open.length - 1; depth >= 0; depth -= 1) {
    const envelope = open[depth];
    if (envelope?.spec.closer === closer.id) {
      envelope.closer = closer;
      open.length = depth;
      return true;
    }
  }
  return false;
}

/**
 * Where the text of `segment` ends, past its terminator. Each element took
 * one separator, and the terminator is one character.
 */
function endOf(segment: PositionedSegment) {
  return (
    segment.elements.reduce(
      (end, element) => end + 1 + element.length,
      segment.offset + segment.id.length,
    ) + 1
  );
}
