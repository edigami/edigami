import type { Segment } from './segments.ts';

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
  readonly opener: Segment;
  /** Absent for envelopes whose spec has no closer. */
  readonly closer?: Segment;
  /** Nested envelopes and plain segments, in order. */
  readonly content: readonly (Envelope | Segment)[];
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
  opener: Segment;
  closer?: Segment;
  content: (DraftEnvelope | Segment)[];
}

/**
 * Groups segments into nested envelopes. Throws when an envelope opens in the
 * wrong place, closes out of order, stays open at the end, or when a segment
 * sits outside every envelope.
 */
export function parseEnvelopes(
  segments: readonly Segment[],
  specs: readonly EnvelopeSpec[] = standardEnvelopeSpecs,
): Envelope[] {
  const byOpener = new Map(specs.map((spec) => [spec.opener, spec]));
  const closers = new Set(specs.flatMap((spec) => spec.closer ?? []));
  const roots: DraftEnvelope[] = [];
  const open: DraftEnvelope[] = [];

  for (const segment of segments) {
    const current = open.at(-1);
    const spec = byOpener.get(segment.id);

    if (spec) {
      if (spec.within !== current?.spec.name) {
        throw new Error(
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
      throw new Error(
        `${segment.id} doesn't close ${current ? current.spec.name : 'anything'}`,
      );
    } else if (current) {
      current.content.push(segment);
    } else {
      throw new Error(`${segment.id} sits outside every envelope`);
    }
  }

  const unclosed = open.at(-1);
  if (unclosed) {
    throw new Error(`${unclosed.spec.name} is missing ${unclosed.spec.closer}`);
  }
  return roots;
}
