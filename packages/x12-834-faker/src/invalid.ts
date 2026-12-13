// Invalid fixtures (RFC 00001, coverage; RFC 00002, section 9): a valid file
// with one thing broken after rendering (mutate.ts). In place of a
// `.truth.json`, each `.x12` file in an `invalid/` folder has a `.error.json`
// sidecar: the error a parser should report, an `ExpectedError`. A break in
// the text itself, such as a cut-off end or a UTF-8 BOM in front, is applied
// to the serialized file.
import type { Fixture } from './fixture.ts';
import { type Mutation, mutate } from './mutate.ts';
import type { Delimiters, Layout, Segment } from './segment.ts';
import { serialize } from './serialize.ts';

/** The current `.error.json` schema version. */
export const expectedErrorSchemaVersion = 1;

/**
 * What is wrong with an invalid file. Each kind names one error a parser
 * should report; `pnpm fixtures:check` maps it to what pyx12 reports.
 * - `se-count-mismatch`: SE01 isn't the number of segments from ST to SE.
 * - `ge-count-mismatch`: GE01 isn't the number of transaction sets in the group.
 * - `iea-count-mismatch`: IEA01 isn't the number of groups in the interchange.
 * - `interchange-control-number-mismatch`: IEA02 isn't the ISA13.
 * - `group-control-number-mismatch`: GE02 isn't the group's GS06.
 * - `transaction-control-number-mismatch`: SE02 isn't the set's ST02.
 * - `unknown-segment`: a segment the guide doesn't define. `segment` and
 *   `actual` are its ID; `expected` is the ID the valid file has there.
 * - `invalid-code`: an element's value isn't in its code list.
 * - `truncated`: the file ends before its IEA does. `expected` and `actual`
 *   are the file's length in bytes before and after the cut.
 * - `bom`: the file starts with a UTF-8 byte-order mark, not ISA.
 *   `expected` is `ISA`; `actual` is the BOM's bytes, `EF BB BF`.
 */
export type ErrorKind =
  | 'se-count-mismatch'
  | 'ge-count-mismatch'
  | 'iea-count-mismatch'
  | 'interchange-control-number-mismatch'
  | 'group-control-number-mismatch'
  | 'transaction-control-number-mismatch'
  | 'unknown-segment'
  | 'invalid-code'
  | 'truncated'
  | 'bom';

/** The error itself: what a parser should report. Every value is JSON-safe. */
export interface ErrorRecord {
  readonly kind: ErrorKind;
  /** The ID of the segment where the error shows, such as `SE`. */
  readonly segment: string;
  /** The element that is wrong, such as `SE01`. */
  readonly element?: string;
  /** The value the file should have had. */
  readonly expected: string | number;
  /** The value the file has. */
  readonly actual: string | number;
}

/** What an invalid fixture's `.error.json` holds. */
export interface ExpectedError {
  /** Bumped when a change to this shape would break a reader. */
  readonly schemaVersion: typeof expectedErrorSchemaVersion;
  readonly fixture: {
    readonly id: string;
    readonly description: string;
    readonly tags: readonly string[];
  };
  readonly error: ErrorRecord;
}

/** An `ExpectedError` as the text of a `.error.json` file. */
export function formatExpectedError(error: ExpectedError): string {
  return `${JSON.stringify(error, null, 2)}\n`;
}

/** One invalid fixture, before it is written. */
export interface InvalidCase {
  /** The fixture folder that holds the `invalid/` folder, such as `fixtures/x12/envelope`. */
  readonly folder: string;
  /** Kebab case; also the file name. */
  readonly id: string;
  /** One sentence: what is broken. */
  readonly description: string;
  readonly tags: readonly string[];
  /** The valid file's rendered segments. */
  readonly segments: readonly Segment[];
  /** What breaks its segments, applied in order. At least one, unless `cut` or `bom` is given. */
  readonly mutations: readonly Mutation[];
  /**
   * How many bytes to cut off the end of the serialized file, after the
   * mutations. Every fixture is ASCII, so a byte is a character; the BOM
   * isn't counted.
   */
  readonly cut?: number;
  /** Whether a UTF-8 BOM goes in front of the file, after the cut. */
  readonly bom?: boolean;
  readonly delimiters: Delimiters;
  readonly layout: Layout;
  readonly error: ErrorRecord;
}

/**
 * The `.x12` file and its `.error.json` sidecar for one invalid case.
 * Throws if the mutations, the cut and the BOM leave the file as it was.
 */
export function invalidFixtures(c: InvalidCase): [Fixture, Fixture] {
  if (c.mutations.length === 0 && c.cut === undefined && c.bom !== true) {
    throw new RangeError(
      `invalid fixture '${c.id}' has no mutations, no cut and no BOM`,
    );
  }
  if (c.bom === true && c.layout.bom) {
    throw new RangeError(
      `the layout of invalid fixture '${c.id}' already has a BOM`,
    );
  }
  const valid = serialize(c.segments, c.delimiters, c.layout);
  const mutated = serialize(
    mutate(c.segments, ...c.mutations),
    c.delimiters,
    c.layout,
  );
  if (
    c.cut !== undefined &&
    (!Number.isInteger(c.cut) || c.cut < 1 || c.cut >= mutated.length)
  ) {
    throw new RangeError(
      `the cut of invalid fixture '${c.id}' must be 1 to ${mutated.length - 1} bytes, got ${c.cut}`,
    );
  }
  const cut =
    c.cut === undefined ? mutated : mutated.slice(0, mutated.length - c.cut);
  const content = c.bom === true ? `\uFEFF${cut}` : cut;
  if (content === valid) {
    throw new RangeError(
      `the mutations of invalid fixture '${c.id}' don't change the file`,
    );
  }
  const expected: ExpectedError = {
    schemaVersion: expectedErrorSchemaVersion,
    fixture: { id: c.id, description: c.description, tags: [...c.tags] },
    error: c.error,
  };
  const base = `${c.folder}/invalid/${c.id}`;
  return [
    { path: `${base}.x12`, content },
    { path: `${base}.error.json`, content: formatExpectedError(expected) },
  ];
}
