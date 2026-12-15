import { checkElements } from './elements.ts';
import type { ParseResult, X12Issue } from './issues.ts';
import type { PositionedSegment } from './reader.ts';
import type { LoopSpec, SegmentUse, TransactionSetSpec } from './spec.ts';

/** One repeat of a loop found in a transaction set, with what it holds. */
export interface Loop {
  /** The loop ID, such as `2100A`. */
  readonly loop: string;
  /** The spec the loop matched. */
  readonly spec: LoopSpec;
  /** Its opener first, then its segments and child loops, in order. */
  readonly content: readonly LoopContent[];
}

/** What a loop, or a transaction set's top level, holds. */
export type LoopContent = Loop | PositionedSegment;

type Entry = SegmentUse | LoopSpec;

/** A loop open now, or the transaction set's top level. */
interface Frame {
  /** Set for a loop the spec recognizes but doesn't read. */
  readonly skipped?: true;
  readonly entries: readonly Entry[];
  /** Absent at the top level. */
  readonly loop?: string;
  readonly content: LoopContent[];
  /** The first entry still allowed: the guide's order never goes back. */
  position: number;
  /** How many times each entry has matched in this repeat of the loop. */
  readonly counts: number[];
}

const opener = (entry: Entry): SegmentUse =>
  'segment' in entry ? entry : entry.content[0];

const matches = (use: SegmentUse, segment: PositionedSegment): boolean =>
  use.segment === segment.id &&
  (use.qualifier === undefined ||
    use.qualifier.values.includes(
      segment.elements[use.qualifier.position - 1] ?? '',
    ));

/**
 * Places a transaction set's segments in the loops its spec defines (RFC
 * 00003, decision 4): a state machine, fed one segment at a time, that never
 * looks ahead.
 *
 * Each segment is matched in the innermost open loop first, then in each loop
 * around it, against the entries the guide puts at or after the last one
 * matched there; the first entry it fits wins. A loop's opener starts a new
 * loop, and closes every loop inside the one it is found in. A segment that
 * fits nowhere is an `unknown-segment` issue: it is kept where it sits, and
 * the matcher stays in its loop, so the next segment is judged as if it
 * weren't there.
 *
 * A segment placed is then checked against the elements its use lists, with
 * {@link checkElements}: its code lists and dates. A bad value is kept as
 * sent.
 *
 * A loop the spec marks `unsupported` is recognized but not read (decision
 * 6): its opener is one `unsupported-loop` issue, and every segment after it
 * is kept in the loop, unchecked and with no issue, until one opens a loop
 * at the same level or higher.
 */
export class LoopMatcher {
  readonly #stack: Frame[];
  readonly #first: number | undefined;

  /**
   * @param opener the transaction set's `ST`, when known, so issues give
   * their number inside the set as SE01 counts.
   */
  constructor(spec: TransactionSetSpec, opener?: PositionedSegment) {
    this.#stack = [
      { entries: spec.content, content: [], position: 0, counts: [] },
    ];
    this.#first = opener?.segmentNumber;
  }

  /** The loops and segments placed so far. */
  get content(): readonly LoopContent[] {
    return (this.#stack[0] as Frame).content;
  }

  /**
   * Places one segment; returns its issues: `unknown-segment` when the spec
   * doesn't allow it there, `unsupported-loop` when it opens a loop the spec
   * doesn't read, none when it sits in such a loop, otherwise those its
   * elements have.
   */
  push(segment: PositionedSegment): readonly X12Issue[] {
    const allowed = new Set<string>();
    // In a skipped loop, only the opener of a loop around it, or beside it,
    // ends the skipping.
    const skipped = this.#stack.findIndex((frame) => frame.skipped);
    const innermost = skipped === -1 ? this.#stack.length - 1 : skipped - 1;
    for (let depth = innermost; depth >= 0; depth--) {
      const frame = this.#stack[depth] as Frame;
      for (let index = frame.position; index < frame.entries.length; index++) {
        const entry = frame.entries[index] as Entry;
        if (skipped !== -1 && 'segment' in entry) continue;
        const count = frame.counts[index] ?? 0;
        if (count >= (entry.max ?? Number.POSITIVE_INFINITY)) continue;
        const use = opener(entry);
        allowed.add(use.segment);
        if (!matches(use, segment)) continue;
        this.#stack.length = depth + 1;
        frame.position = index;
        frame.counts[index] = count + 1;
        let loop = frame.loop;
        if ('segment' in entry) {
          frame.content.push(segment);
        } else {
          loop = entry.loop;
          const content: LoopContent[] = [segment];
          frame.content.push({ loop: entry.loop, spec: entry, content });
          this.#stack.push({
            ...(entry.unsupported ? { skipped: true } : {}),
            entries: entry.content,
            loop: entry.loop,
            content,
            position: 1,
            counts: [1],
          });
          if (entry.unsupported) return [this.#unsupported(segment, entry)];
        }
        return checkElements(segment, use, {
          ...(loop === undefined ? {} : { loop }),
          ...this.#numberInSet(segment),
        });
      }
    }
    const frame = this.#stack[this.#stack.length - 1] as Frame;
    frame.content.push(segment);
    if (skipped !== -1) return [];
    const issue: X12Issue = {
      kind: 'unknown-segment',
      severity: 'error',
      segment: segment.id,
      ...(frame.loop === undefined ? {} : { loop: frame.loop }),
      allowed: [...allowed],
      actual: segment.id,
      message: `${segment.id} isn't allowed ${frame.loop === undefined ? 'at the top of the transaction set' : `in loop ${frame.loop}`} here; allowed: ${[...allowed].join(', ')}`,
      offset: segment.offset,
      segmentNumber: segment.segmentNumber,
      ...this.#numberInSet(segment),
    };
    return [issue];
  }

  /** The issue for the opener of a loop the spec doesn't read. */
  #unsupported(segment: PositionedSegment, spec: LoopSpec): X12Issue {
    return {
      kind: 'unsupported-loop',
      severity: 'error',
      segment: segment.id,
      loop: spec.loop,
      actual: spec.loop,
      message: `Loop ${spec.loop}, opened by ${segment.id}, isn't read; its segments are skipped`,
      offset: segment.offset,
      segmentNumber: segment.segmentNumber,
      ...this.#numberInSet(segment),
    };
  }

  /** The segment's number inside the transaction set, when its ST is known. */
  #numberInSet(segment: PositionedSegment) {
    return this.#first === undefined
      ? {}
      : {
          transactionSetSegmentNumber: segment.segmentNumber - this.#first + 1,
        };
  }
}

/**
 * Places a transaction set's segments, those between its `ST` and `SE`, in
 * the loops its spec defines, with a {@link LoopMatcher}.
 */
export function matchLoops(
  segments: Iterable<PositionedSegment>,
  spec: TransactionSetSpec,
  opener?: PositionedSegment,
): ParseResult<readonly LoopContent[]> {
  const matcher = new LoopMatcher(spec, opener);
  const issues: X12Issue[] = [];
  for (const segment of segments) {
    issues.push(...matcher.push(segment));
  }
  return { value: matcher.content, issues };
}
