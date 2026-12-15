/**
 * Every kind of issue a parser reports (RFC 00003, decision 5). The first ten
 * are the kinds the fixtures' `.error.json` sidecars use, copied verbatim from
 * the faker, which this package can't import; a test checks every sidecar's
 * kind is here. The last five are the parser's own.
 */
export const issueKinds = [
  /** SE01 isn't the number of segments from ST to SE. */
  'se-count-mismatch',
  /** GE01 isn't the number of transaction sets in the group. */
  'ge-count-mismatch',
  /** IEA01 isn't the number of groups in the interchange. */
  'iea-count-mismatch',
  /** IEA02 isn't the ISA13. */
  'interchange-control-number-mismatch',
  /** GE02 isn't the group's GS06. */
  'group-control-number-mismatch',
  /** SE02 isn't the set's ST02. */
  'transaction-control-number-mismatch',
  /** A segment the spec doesn't allow where it sits. */
  'unknown-segment',
  /** An element's value isn't in its code list. */
  'invalid-code',
  /** The file ends before its IEA does. */
  'truncated',
  /** The file starts with a UTF-8 byte-order mark, not ISA. */
  'bom',
  /** The ISA's delimiters clash with each other or with its data. */
  'invalid-delimiters',
  /** The ISA isn't the 106 characters the standard fixes. */
  'invalid-isa-length',
  /** A version the parser doesn't read, in ISA12, GS08 or ST03. */
  'unsupported-version',
  /** A loop the spec recognizes but doesn't read; it is skipped. */
  'unsupported-loop',
  /** A date that isn't a real calendar date. */
  'invalid-date',
] as const;

/** One of {@link issueKinds}. */
export type IssueKind = (typeof issueKinds)[number];

/**
 * One problem found in a file (RFC 00003, decision 5). Every value is
 * JSON-safe, so issues can be logged or snapshotted as they are.
 */
export interface X12Issue {
  /** What is wrong, as one of {@link issueKinds}. */
  readonly kind: IssueKind;
  /**
   * Always `error` in v1: every v1 check is a real fault in the file. The
   * field is here so warnings can come later without a breaking change.
   */
  readonly severity: 'error';
  /** The segment ID, such as `HD`. */
  readonly segment: string;
  /**
   * The element, such as `HD03`, or `DMG05-2` for a component. Absent for a
   * segment-level issue.
   */
  readonly element?: string;
  /** The loop, such as `2300`. Absent outside a transaction set. */
  readonly loop?: string;
  /**
   * The one right value, when it is known: a count such as `2`, or a
   * control number such as `'000000101'`.
   */
  readonly expected?: string | number;
  /**
   * For `invalid-code` and `unknown-segment`: the codes or segments allowed
   * there. Kept apart from `expected`, so no field changes its type.
   */
  readonly allowed?: readonly string[];
  /** What the file has. */
  readonly actual: string | number;
  /** Plain English, for people. Tests don't compare it. */
  readonly message: string;
  /**
   * Where the problem starts in the text, in UTF-16 code units: the
   * element's start for an element issue, the segment's start otherwise.
   */
  readonly offset: number;
  /** The segment's number in the file, from 1. */
  readonly segmentNumber: number;
  /**
   * The segment's number inside its transaction set, counted as SE01 counts
   * (ST is 1). Absent for envelope segments.
   */
  readonly transactionSetSegmentNumber?: number;
}

/**
 * What a parser that reports issues returns (RFC 00003, decision 5): what it
 * read, and every issue it found on the way. `value` holds what was read even
 * when there are issues.
 */
export interface ParseResult<T> {
  /** What was read: the whole text, unless an issue stopped reading or skipped a part. */
  readonly value: T;
  /** Every issue found, in file order; empty when the file has none. */
  readonly issues: readonly X12Issue[];
}

/**
 * Thrown by `parse` when a file has any issue. It holds the whole list, so a
 * caller who catches it loses nothing that `tryParse` would have returned.
 */
export class X12Error extends Error {
  /** Always `X12Error`. */
  override readonly name = 'X12Error';
  /** Every issue found in the file, in file order; never empty when `parse` throws. */
  readonly issues: readonly X12Issue[];

  /**
   * Takes a copy of `issues`. The message is the first issue's, with the count
   * in front when there are more.
   */
  constructor(issues: readonly X12Issue[]) {
    const [first] = issues;
    super(
      first === undefined
        ? 'No issues'
        : issues.length === 1
          ? first.message
          : `${issues.length} issues; the first: ${first.message}`,
    );
    this.issues = [...issues];
  }
}
