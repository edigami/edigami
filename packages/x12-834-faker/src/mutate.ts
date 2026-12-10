// Segment and element overrides after rendering (RFC 00002, section 5): the
// escape hatch for invalid fixtures. The pipeline is build → render → mutate
// → serialize. A mutation takes a valid segment list and returns a new one
// with one thing broken, so the builder and renderer never have to produce a
// broken file. Mutations never change their input.
//
// The serializer still runs after the mutations, so it still refuses a value
// that contains a delimiter and an ISA of the wrong widths. Breaks in the
// text itself, such as cut-off bytes, are applied to the serialized string
// instead; they come with the invalid fixtures that need them.
import type { Element, Segment } from './segment.ts';

/**
 * Picks one segment: the `nth` segment with this ID, counting from 1 (the
 * default). A negative `nth` counts from the end: -1 is the last.
 */
export interface SegmentRef {
  readonly id: string;
  readonly nth?: number;
}

/** One change to a rendered segment list. Returns a new list. */
export type Mutation = (segments: readonly Segment[]) => Segment[];

/** The index of the segment `ref` picks. Throws a `RangeError` if there is none. */
export function findSegment(
  segments: readonly Segment[],
  ref: SegmentRef,
): number {
  const nth = ref.nth ?? 1;
  if (!Number.isInteger(nth) || nth === 0) {
    throw new RangeError(`nth must be a non-zero integer, got ${nth}`);
  }
  const matches: number[] = [];
  segments.forEach((segment, i) => {
    if (segment.id === ref.id) {
      matches.push(i);
    }
  });
  const index = matches[nth > 0 ? nth - 1 : matches.length + nth];
  if (index === undefined) {
    throw new RangeError(
      `no ${describe(ref)}: the list has ${matches.length} ${ref.id} segment(s)`,
    );
  }
  return index;
}

/**
 * Sets the element at `position` (1-based, as in `SE01`) of the segment
 * `ref` picks. `value` is the new element, or a function of the current one
 * (`undefined` past the end). Setting past the end fills the gap with empty
 * elements.
 */
export function setElement(
  ref: SegmentRef,
  position: number,
  value: Element | ((current: Element | undefined) => Element),
): Mutation {
  if (!Number.isInteger(position) || position < 1) {
    throw new RangeError(`position must be 1 or more, got ${position}`);
  }
  return (segments) => {
    const index = findSegment(segments, ref);
    const segment = segments[index] as Segment;
    const elements: Element[] = [...segment.elements];
    while (elements.length < position) {
      elements.push('');
    }
    const current = segment.elements[position - 1];
    elements[position - 1] =
      typeof value === 'function' ? value(current) : value;
    return replaceAt(segments, index, [{ id: segment.id, elements }]);
  };
}

/** Removes the segment `ref` picks. */
export function removeSegment(ref: SegmentRef): Mutation {
  return (segments) => replaceAt(segments, findSegment(segments, ref), []);
}

/** Inserts `segment` right after the one `ref` picks. */
export function insertAfter(ref: SegmentRef, segment: Segment): Mutation {
  return (segments) => {
    const index = findSegment(segments, ref);
    return replaceAt(segments, index, [segments[index] as Segment, segment]);
  };
}

/** Applies the mutations in order. With none, returns a copy of `segments`. */
export function mutate(
  segments: readonly Segment[],
  ...mutations: readonly Mutation[]
): Segment[] {
  return mutations.reduce<Segment[]>((list, m) => m(list), [...segments]);
}

function replaceAt(
  segments: readonly Segment[],
  index: number,
  replacement: readonly Segment[],
): Segment[] {
  return [
    ...segments.slice(0, index),
    ...replacement,
    ...segments.slice(index + 1),
  ];
}

function describe(ref: SegmentRef): string {
  return ref.nth === undefined ? ref.id : `${ref.id} number ${ref.nth}`;
}
