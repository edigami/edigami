import type { X12Issue } from './issues.ts';
import type { Segment } from './segments.ts';

/** The four delimiters an interchange declares in its ISA. */
export interface Delimiters {
  /** Separates elements: the character right after `ISA`. */
  readonly element: string;
  /** Separates the components of a composite element: ISA16. */
  readonly component: string;
  /** Separates the repetitions of a repeating element: ISA11. */
  readonly repetition: string;
  /** Ends each segment: the character right after ISA16. */
  readonly segment: string;
}

/**
 * What {@link readIsa} found:
 *
 * - `read`: the ISA and its delimiters. Reading goes on from `end`; `issues`
 *   holds only issues that don't stop it, such as `invalid-isa-length`.
 * - `stopped`: an issue that makes the rest of the file unreadable, such as
 *   `bom`, `invalid-delimiters` or `unsupported-version`.
 * - `incomplete`: the text ends before the ISA does. Give it more text, or
 *   report the file as cut short.
 */
export type IsaReading =
  | {
      readonly status: 'read';
      readonly delimiters: Delimiters;
      readonly segment: Segment;
      /** The offset right after the segment terminator. */
      readonly end: number;
      readonly issues: readonly X12Issue[];
    }
  | { readonly status: 'stopped'; readonly issues: readonly X12Issue[] }
  | { readonly status: 'incomplete'; readonly issues: readonly [] };

/** The length the standard fixes for ISA, its terminator included. */
const isaLength = 106;
/** The only interchange version v1 reads (ISA12). */
const supportedVersion = '00501';
const elementCount = 16;

/**
 * Reads the ISA at the start of `text` (RFC 00003, decision 3).
 *
 * The element separator is the character right after `ISA`; the 16 elements
 * are then found by counting separators, not by fixed positions, so an ISA
 * whose ISA06 or ISA08 isn't padded is still read, with an
 * `invalid-isa-length` issue.
 */
export function readIsa(text: string): IsaReading {
  if (text.startsWith('﻿')) {
    return stopped({
      kind: 'bom',
      expected: 'ISA',
      actual: 'EF BB BF',
      message: 'The file starts with a byte-order mark (EF BB BF) before ISA',
      offset: 0,
    });
  }
  if (text.length < 3) {
    return 'ISA'.startsWith(text) ? incomplete : notIsa(text);
  }
  if (!text.startsWith('ISA')) return notIsa(text);

  const element = text[3];
  if (element === undefined) return incomplete;
  if (!canDelimit(element)) {
    return stopped({
      kind: 'invalid-delimiters',
      actual: element,
      message: `The element separator after ISA can't be a letter, a digit or a space; it is '${element}'`,
      offset: 3,
    });
  }

  // starts[i] is where ISA(i+1) begins, right after its separator.
  const starts: number[] = [];
  for (let at = 3; starts.length < elementCount; at++) {
    const next = text.indexOf(element, at);
    if (next === -1) return incomplete;
    starts.push(next + 1);
    at = next;
  }
  const componentAt = starts[elementCount - 1] ?? 0;
  const component = text[componentAt];
  const segment = text[componentAt + 1];
  if (component === undefined || segment === undefined) return incomplete;

  const elements = starts.map((start, index) =>
    index === elementCount - 1
      ? component
      : text.slice(start, (starts[index + 1] ?? 0) - 1),
  );
  const at = (number: number) => starts[number - 1] ?? 0;
  const value = (number: number) => elements[number - 1] ?? '';

  // In 00401, ISA11 isn't a separator, so the version comes first.
  const version = value(12);
  if (version !== supportedVersion) {
    return stopped({
      kind: 'unsupported-version',
      element: 'ISA12',
      expected: supportedVersion,
      actual: version,
      message: `Only interchange version ${supportedVersion} is read; ISA12 is '${version}'`,
      offset: at(12),
    });
  }

  const repetition = value(11);
  const delimiterIssue = checkDelimiters(
    { element, component, repetition, segment },
    elements,
    { repetition: at(11), component: componentAt, segment: componentAt + 1 },
  );
  if (delimiterIssue !== undefined) return stopped(delimiterIssue);

  const end = componentAt + 2;
  const issues: X12Issue[] = [];
  if (end !== isaLength) {
    issues.push(
      issue({
        kind: 'invalid-isa-length',
        expected: isaLength,
        actual: end,
        message: `ISA is ${end} characters long instead of ${isaLength}; are ISA06 and ISA08 padded to 15?`,
        offset: 0,
      }),
    );
  }

  return {
    status: 'read',
    delimiters: { element, component, repetition, segment },
    segment: { id: 'ISA', elements },
    end,
    issues,
  };
}

/** The parts of an ISA issue that differ from one issue to the next. */
type IsaIssue = Pick<X12Issue, 'kind' | 'actual' | 'message' | 'offset'> &
  Partial<Pick<X12Issue, 'element' | 'expected' | 'allowed'>> & {
    readonly segment?: string;
  };

const issue = (fields: IsaIssue): X12Issue => ({
  severity: 'error',
  segment: 'ISA',
  segmentNumber: 1,
  ...fields,
});

const stopped = (fields: IsaIssue): IsaReading => ({
  status: 'stopped',
  issues: [issue(fields)],
});

const incomplete: IsaReading = { status: 'incomplete', issues: [] };

/**
 * The text starts with something other than ISA. With no delimiters known,
 * its segment ID is taken as its leading letters and digits, up to three.
 */
const notIsa = (text: string): IsaReading => {
  const actual = /^[A-Za-z0-9]{1,3}/.exec(text)?.[0] ?? text.slice(0, 3);
  return stopped({
    kind: 'unknown-segment',
    segment: actual,
    allowed: ['ISA'],
    actual,
    message: `An interchange starts with ISA, not '${actual}'`,
    offset: 0,
  });
};

/** A delimiter is one character that isn't a letter, a digit or a space. */
const canDelimit = (character: string) =>
  character.length === 1 && !/[A-Za-z0-9 ]/.test(character);

/**
 * Checks decision 3's rules: each delimiter is one character that isn't a
 * letter, digit or space, the four differ, and none appears in ISA's data.
 * The element separator was checked already.
 */
function checkDelimiters(
  delimiters: Delimiters,
  elements: readonly string[],
  offsets: { repetition: number; component: number; segment: number },
): IsaIssue | undefined {
  const named = [
    ['repetition', 'repetition separator (ISA11)', 'ISA11'],
    ['component', 'component separator (ISA16)', 'ISA16'],
    ['segment', 'segment terminator', undefined],
  ] as const;
  const seen = [delimiters.element];
  for (const [key, name, element] of named) {
    const character = delimiters[key];
    const at = { offset: offsets[key], ...(element && { element }) };
    if (!canDelimit(character)) {
      return {
        kind: 'invalid-delimiters',
        actual: character,
        message: `The ${name} must be one character that isn't a letter, a digit or a space; it is '${character}'`,
        ...at,
      };
    }
    if (seen.includes(character)) {
      return {
        kind: 'invalid-delimiters',
        actual: character,
        message: `The ${name} '${character}' is already used as another delimiter`,
        ...at,
      };
    }
    seen.push(character);
    // ISA01–ISA15 hold data, except ISA11, the repetition separator itself.
    const inData = elements
      .slice(0, 15)
      .findIndex((data, index) => index !== 10 && data.includes(character));
    if (inData !== -1) {
      return {
        kind: 'invalid-delimiters',
        actual: character,
        message: `The ${name} '${character}' appears inside ISA${String(inData + 1).padStart(2, '0')}`,
        ...at,
      };
    }
  }
  return undefined;
}
