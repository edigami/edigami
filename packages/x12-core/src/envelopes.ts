import type { Segment } from './segments.ts';

/**
 * Describes one kind of envelope: the segment that opens it, the segment that
 * closes it and the envelope it sits in. New kinds are added by declaring
 * another spec and passing it to {@link parseEnvelopes}.
 */
export interface EnvelopeSpec {
  /** Our own name for this kind of envelope. */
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

/** `ISA` … `IEA`: the outermost envelope, holding batches and exchange receipts. */
export const exchangeSpec: EnvelopeSpec = {
  name: 'exchange',
  opener: 'ISA',
  closer: 'IEA',
};

/** `GS` … `GE`: documents that share the same function. */
export const batchSpec: EnvelopeSpec = {
  name: 'batch',
  opener: 'GS',
  closer: 'GE',
  within: 'exchange',
};

/** `ST` … `SE`: the body of one document. */
export const documentSpec: EnvelopeSpec = {
  name: 'document',
  opener: 'ST',
  closer: 'SE',
  within: 'batch',
};

/** `TA1`: confirms receipt of an exchange; stands alone with no batch or document around it. */
export const exchangeReceiptSpec: EnvelopeSpec = {
  name: 'exchange-receipt',
  opener: 'TA1',
  within: 'exchange',
};

/** The envelopes every X12 exchange uses. */
export const standardEnvelopeSpecs: readonly EnvelopeSpec[] = [
  exchangeSpec,
  batchSpec,
  documentSpec,
  exchangeReceiptSpec,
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
