/**
 * The X12 data type of an element: `ID` a code, `AN` text, `DT` a date, `TM`
 * a time, `N0` or `R` a number, or `composite`, an element made of components.
 */
export type ElementType = 'ID' | 'AN' | 'DT' | 'TM' | 'N0' | 'R' | 'composite';

/** One element of a segment, or one component of a composite element. */
export interface ElementSpec {
  /** Its position, from 1: the 3 in `DMG03`, or the 2 in `DMG05-2`. */
  readonly position: number;
  /** Its X12 data type, which says how its value is checked. */
  readonly type: ElementType;
  /** The code list, for an `ID` element that has one. */
  readonly codes?: readonly string[];
  /**
   * For a date sent as text with its format beside it, such as DTP03: the
   * position of the element naming the format. `D8` (`CCYYMMDD`) and `RD8`
   * (`CCYYMMDD-CCYYMMDD`) are checked as dates; any other is left alone.
   */
  readonly formatQualifier?: number;
  /** How many times the element may repeat, when it may more than once. */
  readonly repeat?: number;
  /** For a `composite`: its components, described the same way. */
  readonly components?: readonly ElementSpec[];
  /** What the element holds, such as `gender code`; used only in issue messages. */
  readonly description: string;
}

/**
 * The values an element must hold for a segment to match: how the spec tells
 * `NM1*IL`, a member's name, from `NM1*70`, an incorrect one.
 */
export interface Qualifier {
  /** The element's position, from 1, as in NM1**01**. */
  readonly position: number;
  /** The codes, any one of which the element must hold for the segment to match. */
  readonly values: readonly string[];
}

/** A segment where it is used in a loop, or at the top of a transaction set. */
export interface SegmentUse {
  /** The segment ID, such as `NM1`. */
  readonly segment: string;
  /** How many times it may repeat here; absent when there is no limit (`>1`). */
  readonly max?: number;
  /** When set, a segment matches this use only if it holds one of these values. */
  readonly qualifier?: Qualifier;
  /**
   * The elements something reads or checks: an `ID` element's code list, and
   * dates. An element not listed is kept as text, unchecked.
   */
  readonly elements?: readonly ElementSpec[];
  /** Where the entry comes from, such as a row of a companion guide. The matcher doesn't read it. */
  readonly source?: string;
}

/**
 * A loop: a run of segments and child loops, in the order the guide gives
 * them. Its first entry is the segment that opens it, with the qualifier that
 * tells it from other loops opening on the same segment.
 */
export interface LoopSpec {
  /** The loop ID, such as `2100A`. */
  readonly loop: string;
  /**
   * How many times the loop may repeat where it sits; absent when there is
   * no limit (`>1`). The opener's own `max` is ignored: a second opener starts
   * the loop's next repeat.
   */
  readonly max?: number;
  /**
   * Set for a loop the spec recognizes but doesn't read (RFC 00003, decision
   * 6): its content need hold only its opener. When it opens, the matcher
   * reports an `unsupported-loop` issue, and keeps every segment after it in
   * the loop, unchecked, until one opens a loop at the same level or higher.
   */
  readonly unsupported?: true;
  /** The opener first, then the loop's other segments and child loops, in order. */
  readonly content: readonly [SegmentUse, ...(SegmentUse | LoopSpec)[]];
  /** Where the entry comes from, such as a row of a companion guide. The matcher doesn't read it. */
  readonly source?: string;
}

/**
 * The structure an implementation guide defines for one transaction set
 * (RFC 00003, decision 4): what sits between its `ST` and `SE`, in order.
 * Written in advance, by hand, and passed to the parser as input.
 */
export interface TransactionSetSpec {
  /** ST01, such as `834`. */
  readonly transactionSet: string;
  /** The guide, as ST03 and GS08 name it, such as `005010X220A1`. */
  readonly implementation: string;
  /** The segments and loops between ST and SE, in order. */
  readonly content: readonly (SegmentUse | LoopSpec)[];
}
