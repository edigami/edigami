// Segments as data, and the profiles that decide how they become text.
// serialize.ts turns a segment list into a string; nothing here touches bytes.

/** One element: a plain value, or a composite given as its components. */
export type Element = string | readonly string[];

/** One X12 segment: its ID (`ISA`, `NM1`, …) and its elements in order. */
export interface Segment {
  readonly id: string;
  readonly elements: readonly Element[];
}

/** The four separators. ISA11 and ISA16 carry `repetition` and `component`. */
export interface Delimiters {
  readonly element: string;
  readonly component: string;
  readonly repetition: string;
  readonly segment: string;
}

/** What follows each segment terminator, and whether the file starts with a UTF-8 BOM. */
export interface Layout {
  readonly newline: 'none' | 'lf' | 'crlf';
  readonly bom: boolean;
}

/** `*`, `:`, `^`, `~`: the separators most 5010 senders use. */
export const defaultDelimiters: Delimiters = {
  element: '*',
  component: ':',
  repetition: '^',
  segment: '~',
};

/** All segments on one line, no BOM. */
export const oneLine: Layout = { newline: 'none', bom: false };

/** One segment per line, LF after each terminator, no BOM. */
export const linePerSegment: Layout = { newline: 'lf', bom: false };

/** Field widths of ISA01–ISA16. Every ISA element is fixed-width. */
export const isaWidths: readonly number[] = [
  2, 10, 2, 10, 2, 15, 2, 15, 6, 4, 1, 5, 9, 1, 1, 1,
];

/** The ISA values a caller chooses. ISA11 and ISA16 come from the delimiters. */
export interface IsaFields {
  /** ISA01. Default `00` (no authorization information). */
  readonly authorizationQualifier?: string;
  /** ISA02. Default blank. */
  readonly authorization?: string;
  /** ISA03. Default `00` (no security information). */
  readonly securityQualifier?: string;
  /** ISA04. Default blank. */
  readonly security?: string;
  /** ISA05. */
  readonly senderQualifier: string;
  /** ISA06. */
  readonly senderId: string;
  /** ISA07. */
  readonly receiverQualifier: string;
  /** ISA08. */
  readonly receiverId: string;
  /** ISA09, `YYMMDD`. */
  readonly date: string;
  /** ISA10, `HHMM`. */
  readonly time: string;
  /** ISA12. Default `00501`. */
  readonly version?: string;
  /** ISA13, 1–999999999. Written zero-padded to 9 digits. */
  readonly controlNumber: number;
  /** ISA14. Default `0` (no TA1 requested). */
  readonly acknowledgmentRequested?: '0' | '1';
  /** ISA15. */
  readonly usage: 'P' | 'T';
}

/**
 * Builds an ISA segment with every element padded to its fixed width:
 * text is right-padded with spaces, ISA13 is left-padded with zeros.
 * Throws a `RangeError` if a value is too long or malformed.
 */
export function isa(fields: IsaFields, delimiters: Delimiters): Segment {
  if (!/^\d{6}$/.test(fields.date)) {
    throw new RangeError(`ISA09 must be YYMMDD, got '${fields.date}'`);
  }
  if (!/^\d{4}$/.test(fields.time)) {
    throw new RangeError(`ISA10 must be HHMM, got '${fields.time}'`);
  }
  const n = fields.controlNumber;
  if (!Number.isInteger(n) || n < 1 || n > 999_999_999) {
    throw new RangeError(
      `ISA13 must be an integer from 1 to 999999999, got ${n}`,
    );
  }
  const values = [
    fields.authorizationQualifier ?? '00',
    fields.authorization ?? '',
    fields.securityQualifier ?? '00',
    fields.security ?? '',
    fields.senderQualifier,
    fields.senderId,
    fields.receiverQualifier,
    fields.receiverId,
    fields.date,
    fields.time,
    delimiters.repetition,
    fields.version ?? '00501',
    String(n).padStart(9, '0'),
    fields.acknowledgmentRequested ?? '0',
    fields.usage,
    delimiters.component,
  ];
  const elements = values.map((value, i) => {
    const width = isaWidths[i] as number;
    if (value.length > width) {
      throw new RangeError(
        `ISA${pad2(i + 1)} is ${width} characters wide, got '${value}'`,
      );
    }
    return value.padEnd(width, ' ');
  });
  return { id: 'ISA', elements };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
