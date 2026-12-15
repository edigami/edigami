import type { ParseResult, X12Issue } from './issues.ts';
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
}

/** An envelope found in a stream of segments. */
export interface Envelope {
  readonly spec: EnvelopeSpec;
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
};

/** `GS` … `GE`: transaction sets of the same functional kind. */
export const functionalGroupEnvelope: EnvelopeSpec = {
  name: 'functional-group',
  opener: 'GS',
  closer: 'GE',
  within: 'interchange',
};

/** `ST` … `SE`: the body of one transaction set. */
export const transactionSetEnvelope: EnvelopeSpec = {
  name: 'transaction-set',
  opener: 'ST',
  closer: 'SE',
  within: 'functional-group',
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
 * envelopes. It checks nesting only: the counts and control numbers are not
 * checked yet.
 *
 * Faults are issues, not exceptions (RFC 00003, decision 5), and each one
 * gives one issue:
 *
 * - `unknown-segment` for an envelope that opens in the wrong place, a closer
 *   out of order and a segment outside every envelope. Its `allowed` lists
 *   the envelope segments allowed there. Reading goes on: the envelope still
 *   opens where it is found, and a closer out of order closes the envelope it
 *   belongs to and every envelope open inside it.
 * - `truncated` when the segments end with an envelope still open, given once
 *   for the outermost one, with where the last segment ends.
 *
 * A segment outside every envelope is left out of `value`.
 */
export function parseEnvelopes(
  segments: Iterable<PositionedSegment>,
  specs: readonly EnvelopeSpec[] = standardEnvelopeSpecs,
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
    const end = endOf(last);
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
