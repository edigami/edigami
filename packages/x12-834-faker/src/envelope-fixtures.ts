// The envelope fixtures in `fixtures/x12/envelope/` (RFC 00001, coverage;
// RFC 00002, section 12): files for x12-core's tests of what doesn't depend
// on the transaction set, such as several GS groups or ST sets per ISA, other
// delimiters, ISA11 values and every newline layout.
//
// Each transaction set's body is a registered scenario's 834 body, so every
// file is a real 834 that pyx12 can check, and each set is told apart by its
// BGN02. Each `.x12` file has a `.truth.json` (an `EnvelopeTruth`) that
// records the delimiters, the layout and every control number and count, for
// tests to compare with what a parser reads.
//
// A UTF-8 byte-order mark isn't valid X12, so no valid file here has one; it
// belongs in the invalid fixtures (RFC 00001).
//
// The invalid envelope fixtures in `invalid/` are valid ones with one control
// value broken after rendering (mutate.ts), with the end of the file cut
// off, or with a BOM in front. Each has a `.error.json` (an
// `ExpectedError`, invalid.ts) instead of a truth; `pnpm fixtures:check`
// checks that pyx12 rejects the file for that reason.
import { plainDate } from './dates.ts';
import { renderEnvelope } from './envelope.ts';
import type { Fixture } from './fixture.ts';
import { type ErrorRecord, invalidFixtures } from './invalid.ts';
import { findSegment, type Mutation, setElement } from './mutate.ts';
import { envelopeParties, implementation834, render834Body } from './render.ts';
import type { Scenario } from './scenario.ts';
import { scenarios } from './scenarios/index.ts';
import {
  type Delimiters,
  defaultDelimiters,
  type Layout,
  linePerSegment,
  oneLine,
  type Segment,
} from './segment.ts';
import { serialize } from './serialize.ts';

/** The folder for envelope fixtures. */
export const envelopeFolder = 'fixtures/x12/envelope';

/** One envelope fixture, before it is built. */
export interface EnvelopeCase {
  /** Kebab case; also the file name. */
  readonly id: string;
  /** One sentence: what the envelope shows. */
  readonly description: string;
  readonly tags: readonly string[];
  /** ISA13 and IEA02. */
  readonly controlNumber: number;
  readonly delimiters: Delimiters;
  readonly layout: Layout;
  /**
   * One entry per GS group, each listing the scenario ids whose 834 bodies
   * become its transaction sets, in order.
   */
  readonly groups: readonly (readonly string[])[];
}

/** The current envelope `.truth.json` schema version. */
export const envelopeTruthSchemaVersion = 1;

/** What an envelope fixture's `.truth.json` holds. Every value is JSON-safe. */
export interface EnvelopeTruth {
  /** Bumped when a change to this shape would break a reader. */
  readonly schemaVersion: typeof envelopeTruthSchemaVersion;
  readonly fixture: {
    readonly id: string;
    readonly description: string;
    readonly tags: readonly string[];
  };
  readonly delimiters: Delimiters;
  readonly layout: Layout;
  readonly interchange: {
    /** ISA13 and IEA02, as written: 9 digits. */
    readonly controlNumber: string;
    /** ISA09, `YYMMDD`. */
    readonly date: string;
    /** ISA10, `HHMM`. */
    readonly time: string;
    /** ISA06, without its padding. */
    readonly senderId: string;
    /** ISA08, without its padding. */
    readonly receiverId: string;
  };
  readonly groups: readonly {
    /** GS06 and GE02. */
    readonly controlNumber: string;
    /** GS01. */
    readonly functionalId: string;
    /** GS08. */
    readonly version: string;
    readonly transactionSets: readonly {
      /** ST02 and SE02. */
      readonly controlNumber: string;
      /** ST01. */
      readonly code: string;
      /** SE01: the segments from ST to SE, both included. */
      readonly segmentCount: number;
      /** The scenario whose body this set is; its 834 fixture has its truth. */
      readonly scenario: string;
    }[];
  }[];
}

const asOf = plainDate(2026, 12, 10);
const time = '0800';

/** Every envelope fixture, in the order `SOURCES.md` lists them. */
export const envelopeCases: readonly EnvelopeCase[] = [
  {
    id: 'one-set-line-per-segment',
    description:
      'One 834 in one group with the usual delimiters, one segment per line (LF).',
    tags: ['one-group', 'one-set', 'usual-delimiters', 'lf'],
    controlNumber: 101,
    delimiters: defaultDelimiters,
    layout: linePerSegment,
    groups: [['add-subscriber-alone']],
  },
  {
    id: 'one-set-one-line',
    description:
      'One 834 in one group with the usual delimiters, every segment on one line.',
    tags: ['one-group', 'one-set', 'usual-delimiters', 'one-line'],
    controlNumber: 102,
    delimiters: defaultDelimiters,
    layout: oneLine,
    groups: [['add-subscriber-alone']],
  },
  {
    id: 'one-set-crlf',
    description:
      'One 834 in one group with the usual delimiters, one segment per line (CRLF).',
    tags: ['one-group', 'one-set', 'usual-delimiters', 'crlf'],
    controlNumber: 103,
    delimiters: defaultDelimiters,
    layout: { newline: 'crlf', bom: false },
    groups: [['add-subscriber-alone']],
  },
  {
    id: 'several-sets-one-group',
    description: 'Three 834s in one group: ST02 runs 0001 to 0003.',
    tags: ['one-group', 'several-sets', 'usual-delimiters', 'lf'],
    controlNumber: 104,
    delimiters: defaultDelimiters,
    layout: linePerSegment,
    groups: [
      [
        'add-subscriber-alone',
        'add-subscriber-with-dependents',
        'change-subscriber-name',
      ],
    ],
  },
  {
    id: 'several-groups',
    description:
      'Two groups of one 834 each: GS06 runs 1 to 2 and ST02 keeps counting across them.',
    tags: ['several-groups', 'one-set', 'usual-delimiters', 'lf'],
    controlNumber: 105,
    delimiters: defaultDelimiters,
    layout: linePerSegment,
    groups: [['add-subscriber-alone'], ['terminate-subscriber']],
  },
  {
    id: 'several-groups-several-sets',
    description: 'Two groups of two 834s each, every segment on one line.',
    tags: ['several-groups', 'several-sets', 'usual-delimiters', 'one-line'],
    controlNumber: 106,
    delimiters: defaultDelimiters,
    layout: oneLine,
    groups: [
      ['add-subscriber-alone', 'add-dependent-to-subscriber'],
      ['terminate-dependent', 'cancel-subscriber'],
    ],
  },
  {
    id: 'pipe-element-separator',
    description:
      'One 834 with `|` between elements and `>` between components.',
    tags: ['one-group', 'one-set', 'other-delimiters', 'lf'],
    controlNumber: 107,
    delimiters: { element: '|', component: '>', repetition: '^', segment: '~' },
    layout: linePerSegment,
    groups: [['add-subscriber-with-dependents']],
  },
  {
    id: 'repetition-separator-brace',
    description: 'One 834 with `{` as the repetition separator in ISA11.',
    tags: ['one-group', 'one-set', 'isa11', 'lf'],
    controlNumber: 108,
    delimiters: { ...defaultDelimiters, repetition: '{' },
    layout: linePerSegment,
    groups: [['add-subscriber-alone']],
  },
  {
    id: 'all-delimiters-changed',
    description:
      'Two 834s with every delimiter changed: `!` elements, `\\` components, `}` repetition and `|` segment terminators, on one line.',
    tags: [
      'one-group',
      'several-sets',
      'other-delimiters',
      'isa11',
      'one-line',
    ],
    controlNumber: 109,
    delimiters: {
      element: '!',
      component: '\\',
      repetition: '}',
      segment: '|',
    },
    layout: oneLine,
    groups: [['change-subscriber-name', 'monthly-audit']],
  },
];

function scenarioById(id: string): Scenario {
  const found = scenarios.find((s) => s.id === id);
  if (found === undefined) {
    throw new Error(`envelope fixture uses unknown scenario '${id}'`);
  }
  return found;
}

/** The interchange for one case, as segments ready to serialize. */
export function envelopeSegments(c: EnvelopeCase): Segment[] {
  const models = c.groups.map((ids) =>
    ids.map((id) => scenarioById(id).build()),
  );
  const first = models[0]?.[0];
  if (first === undefined) {
    throw new RangeError(`envelope fixture '${c.id}' has no transaction set`);
  }
  const parties = envelopeParties(first);
  for (const model of models.flat()) {
    if (JSON.stringify(envelopeParties(model)) !== JSON.stringify(parties)) {
      throw new RangeError(
        `envelope fixture '${c.id}' mixes senders or receivers`,
      );
    }
  }
  return renderEnvelope({
    interchange: parties.interchange,
    controlNumber: c.controlNumber,
    asOf,
    time,
    delimiters: c.delimiters,
    groups: models.map((group) => ({
      functionalId: 'BE',
      senderCode: parties.senderCode,
      receiverCode: parties.receiverCode,
      transactionSets: group.map((model) => ({
        code: '834',
        implementation: implementation834,
        segments: render834Body(model),
      })),
    })),
  });
}

type SetTruth = EnvelopeTruth['groups'][number]['transactionSets'][number];
type GroupTruth = Omit<EnvelopeTruth['groups'][number], 'transactionSets'> & {
  transactionSets: SetTruth[];
};

/**
 * The truth for one case, read back from its rendered segments, so it records
 * the numbers the file really has.
 */
export function envelopeTruthOf(
  c: EnvelopeCase,
  segments: readonly Segment[] = envelopeSegments(c),
): EnvelopeTruth {
  const value = (s: Segment, i: number): string => s.elements[i] as string;
  const groups: GroupTruth[] = [];
  let code = '';
  for (const s of segments) {
    if (s.id === 'GS') {
      groups.push({
        controlNumber: value(s, 5),
        functionalId: value(s, 0),
        version: value(s, 7),
        transactionSets: [],
      });
    } else if (s.id === 'ST') {
      code = value(s, 0);
    } else if (s.id === 'SE') {
      const g = groups.length - 1;
      const group = groups[g] as GroupTruth;
      group.transactionSets.push({
        controlNumber: value(s, 1),
        code,
        segmentCount: Number(value(s, 0)),
        scenario: c.groups[g]?.[group.transactionSets.length] as string,
      });
    }
  }
  const isaSegment = segments[0] as Segment;
  return {
    schemaVersion: envelopeTruthSchemaVersion,
    fixture: { id: c.id, description: c.description, tags: c.tags },
    delimiters: c.delimiters,
    layout: c.layout,
    interchange: {
      controlNumber: value(isaSegment, 12),
      date: value(isaSegment, 8),
      time: value(isaSegment, 9),
      senderId: value(isaSegment, 5).trimEnd(),
      receiverId: value(isaSegment, 7).trimEnd(),
    },
    groups,
  };
}

/** One invalid envelope fixture: a valid one with one thing broken. */
export interface EnvelopeInvalidCase {
  /** Kebab case; also the file name. */
  readonly id: string;
  /** One sentence: what is broken. */
  readonly description: string;
  readonly tags: readonly string[];
  /** The id of the valid envelope case it breaks. */
  readonly base: string;
  /**
   * What breaks the base, and the error a parser should report. Gets the
   * valid segments and the valid file's text, and reads the expected value
   * from them, so it can't drift. `cut` is how many bytes to cut off the end
   * of the file, after the mutations; `bom` puts a UTF-8 BOM in front.
   */
  readonly breaks: (
    segments: readonly Segment[],
    text: string,
  ) => {
    readonly mutations: readonly Mutation[];
    readonly cut?: number;
    readonly bom?: boolean;
    readonly error: ErrorRecord;
  };
}

/** The element at `position` (1-based) of the segment `ref` picks, as text. */
function elementOf(
  segments: readonly Segment[],
  id: string,
  nth: number,
  position: number,
): string {
  const segment = segments[findSegment(segments, { id, nth })] as Segment;
  return String(segment.elements[position - 1]);
}

/** SE01 of one transaction set, moved by `by`. */
function seCountOff(nth: number, by: number): EnvelopeInvalidCase['breaks'] {
  return (segments) => {
    const expected = Number(elementOf(segments, 'SE', nth, 1));
    const actual = expected + by;
    return {
      mutations: [setElement({ id: 'SE', nth }, 1, String(actual))],
      error: {
        kind: 'se-count-mismatch',
        segment: 'SE',
        element: 'SE01',
        expected,
        actual,
      },
    };
  };
}

/**
 * A count in the trailer of one group or of the interchange, moved by `by`:
 * GE01 (`segment` `GE`, the `nth` group) or IEA01 (`segment` `IEA`).
 */
function trailerCountOff(
  segment: 'GE' | 'IEA',
  nth: number,
  by: number,
): EnvelopeInvalidCase['breaks'] {
  return (segments) => {
    const expected = Number(elementOf(segments, segment, nth, 1));
    const actual = expected + by;
    return {
      mutations: [setElement({ id: segment, nth }, 1, String(actual))],
      error: {
        kind: segment === 'GE' ? 'ge-count-mismatch' : 'iea-count-mismatch',
        segment,
        element: `${segment}01`,
        expected,
        actual,
      },
    };
  };
}

/**
 * The control number in a trailer set to `to(expected)`, so it no longer
 * matches its header's: IEA02 against ISA13 (`trailer` `IEA`), or SE02
 * against the `nth` set's ST02 (`trailer` `SE`).
 */
function trailerControlNumberOff(
  trailer: 'IEA' | 'SE',
  nth: number,
  to: (expected: string, segments: readonly Segment[]) => string,
): EnvelopeInvalidCase['breaks'] {
  const [header, position] = trailer === 'IEA' ? ['ISA', 13] : ['ST', 2];
  return (segments) => {
    const expected = elementOf(segments, header, nth, position);
    const actual = to(expected, segments);
    return {
      mutations: [setElement({ id: trailer, nth }, 2, actual)],
      error: {
        kind:
          trailer === 'IEA'
            ? 'interchange-control-number-mismatch'
            : 'transaction-control-number-mismatch',
        segment: trailer,
        element: `${trailer}02`,
        expected,
        actual,
      },
    };
  };
}

/**
 * The file cut off so that only its first `keep(text)` bytes are left. The
 * cut stays inside the IEA: a deeper one also loses the GE or SE, and pyx12
 * reports each missing trailer as another error.
 */
function truncate(
  keep: (text: string) => number,
): EnvelopeInvalidCase['breaks'] {
  return (_, text) => {
    const actual = keep(text);
    if (actual < text.lastIndexOf('IEA') || actual >= text.trimEnd().length) {
      throw new RangeError(
        `a cut to ${actual} of ${text.length} bytes isn't inside the IEA`,
      );
    }
    return {
      mutations: [],
      cut: text.length - actual,
      error: {
        kind: 'truncated',
        segment: 'IEA',
        expected: text.length,
        actual,
      },
    };
  };
}

/** A UTF-8 BOM in front of the file, where its ISA should start it. */
function withBom(): EnvelopeInvalidCase['breaks'] {
  return (_, text) => ({
    mutations: [],
    bom: true,
    error: {
      kind: 'bom',
      segment: 'ISA',
      expected: text.slice(0, 3),
      actual: 'EF BB BF',
    },
  });
}

/** `n` plus one, padded with zeros to `n`'s width. */
function next(n: string): string {
  return String(Number(n) + 1).padStart(n.length, '0');
}

/** Every invalid envelope fixture, in the order `SOURCES.md` lists them. */
export const envelopeInvalidCases: readonly EnvelopeInvalidCase[] = [
  {
    id: 'se-count-one-too-many',
    description: 'SE01 counts one segment more than the set has.',
    tags: ['se-count', 'one-set', 'lf'],
    base: 'one-set-line-per-segment',
    breaks: seCountOff(1, +1),
  },
  {
    id: 'se-count-one-too-few-other-delimiters',
    description:
      'The second set’s SE01 counts one segment fewer than it has, in a file with every delimiter changed, on one line.',
    tags: ['se-count', 'several-sets', 'other-delimiters', 'one-line'],
    base: 'all-delimiters-changed',
    breaks: seCountOff(-1, -1),
  },
  {
    id: 'ge02-repeats-first-group',
    description:
      'The second group’s GE02 repeats the first group’s control number instead of its own GS06.',
    tags: ['group-control-number', 'several-groups', 'lf'],
    base: 'several-groups',
    breaks: (segments) => {
      const expected = elementOf(segments, 'GS', 2, 6);
      const actual = elementOf(segments, 'GS', 1, 6);
      return {
        mutations: [setElement({ id: 'GE', nth: 2 }, 2, actual)],
        error: {
          kind: 'group-control-number-mismatch',
          segment: 'GE',
          element: 'GE02',
          expected,
          actual,
        },
      };
    },
  },
  {
    id: 'ge-count-one-too-many',
    description: 'GE01 counts one transaction set more than the group has.',
    tags: ['ge-count', 'several-sets', 'lf'],
    base: 'several-sets-one-group',
    breaks: trailerCountOff('GE', 1, +1),
  },
  {
    id: 'ge-count-one-too-few-one-line',
    description:
      'The second group’s GE01 counts one transaction set fewer than it has, in a file on one line.',
    tags: ['ge-count', 'several-groups', 'several-sets', 'one-line'],
    base: 'several-groups-several-sets',
    breaks: trailerCountOff('GE', 2, -1),
  },
  {
    id: 'iea-count-one-too-many-crlf',
    description:
      'IEA01 counts one group more than the interchange has, in a CRLF file.',
    tags: ['iea-count', 'one-group', 'crlf'],
    base: 'one-set-crlf',
    breaks: trailerCountOff('IEA', 1, +1),
  },
  {
    id: 'iea-count-one-too-few',
    description: 'IEA01 counts one group fewer than the interchange has.',
    tags: ['iea-count', 'several-groups', 'lf'],
    base: 'several-groups',
    breaks: trailerCountOff('IEA', 1, -1),
  },
  {
    id: 'iea02-next-interchange',
    description:
      'IEA02 is the next interchange’s control number instead of ISA13.',
    tags: ['interchange-control-number', 'one-group', 'lf'],
    base: 'one-set-line-per-segment',
    breaks: trailerControlNumberOff('IEA', 1, next),
  },
  {
    id: 'iea02-without-leading-zeros-one-line',
    description:
      'IEA02 is ISA13 without its leading zeros, in a file on one line.',
    tags: ['interchange-control-number', 'one-group', 'one-line'],
    base: 'one-set-one-line',
    breaks: trailerControlNumberOff('IEA', 1, (n) => String(Number(n))),
  },
  {
    id: 'se02-repeats-previous-set',
    description:
      'The third set’s SE02 repeats the second set’s control number instead of its own ST02.',
    tags: ['transaction-control-number', 'several-sets', 'lf'],
    base: 'several-sets-one-group',
    breaks: trailerControlNumberOff('SE', 3, (_, segments) =>
      elementOf(segments, 'ST', 2, 2),
    ),
  },
  {
    id: 'se02-next-set-crlf',
    description:
      'SE02 is the next set’s control number instead of its own ST02, in a CRLF file.',
    tags: ['transaction-control-number', 'one-set', 'crlf'],
    base: 'one-set-crlf',
    breaks: trailerControlNumberOff('SE', 1, next),
  },
  {
    id: 'truncated-iea-terminator',
    description:
      'The file is cut off just before the IEA’s segment terminator.',
    tags: ['truncated', 'one-group', 'lf'],
    base: 'one-set-line-per-segment',
    breaks: truncate((text) => text.trimEnd().length - 1),
  },
  {
    id: 'truncated-inside-iea02-crlf',
    description:
      'The file is cut off inside IEA02, four digits short, in a CRLF file.',
    tags: ['truncated', 'one-group', 'crlf'],
    base: 'one-set-crlf',
    breaks: truncate((text) => text.trimEnd().length - 1 - 4),
  },
  {
    id: 'truncated-before-iea-one-line',
    description:
      'The file is cut off just before the IEA, in a file on one line.',
    tags: ['truncated', 'one-group', 'one-line'],
    base: 'one-set-one-line',
    breaks: truncate((text) => text.lastIndexOf('IEA')),
  },
  {
    id: 'truncated-before-iea',
    description:
      'The file is cut off just before the IEA, in a file with several groups.',
    tags: ['truncated', 'several-groups', 'lf'],
    base: 'several-groups',
    breaks: truncate((text) => text.lastIndexOf('IEA')),
  },
  {
    id: 'bom-crlf',
    description:
      'The file starts with a UTF-8 byte-order mark, as some Windows editors save it, in a CRLF file.',
    tags: ['bom', 'one-group', 'crlf'],
    base: 'one-set-crlf',
    breaks: withBom(),
  },
];

function envelopeCaseById(id: string): EnvelopeCase {
  const found = envelopeCases.find((c) => c.id === id);
  if (found === undefined) {
    throw new Error(`invalid envelope fixture breaks unknown case '${id}'`);
  }
  return found;
}

/** What one invalid envelope case breaks, and the error it records. */
export function envelopeBreaksOf(
  c: EnvelopeInvalidCase,
): ReturnType<EnvelopeInvalidCase['breaks']> {
  const base = envelopeCaseById(c.base);
  const segments = envelopeSegments(base);
  return c.breaks(segments, serialize(segments, base.delimiters, base.layout));
}

/** The `.x12` file and `.error.json` of one invalid envelope case. */
export function envelopeInvalidFixtures(
  c: EnvelopeInvalidCase,
): [Fixture, Fixture] {
  const base = envelopeCaseById(c.base);
  const segments = envelopeSegments(base);
  const { mutations, cut, bom, error } = c.breaks(
    segments,
    serialize(segments, base.delimiters, base.layout),
  );
  return invalidFixtures({
    folder: envelopeFolder,
    id: c.id,
    description: c.description,
    tags: c.tags,
    segments,
    mutations,
    ...(cut === undefined ? {} : { cut }),
    ...(bom === undefined ? {} : { bom }),
    delimiters: base.delimiters,
    layout: base.layout,
    error,
  });
}

/** The error of an invalid case, for its row in `SOURCES.md`. */
function errorCell(error: ErrorRecord): string {
  const what =
    error.kind === 'truncated'
      ? `${error.actual} of ${error.expected} bytes left`
      : error.kind === 'bom'
        ? `${error.actual} where the valid file has ${error.expected}`
        : `${error.element ?? error.segment}: ${error.actual}, not ${error.expected}`;
  return `\`${error.kind}\` (${what})`;
}

/** Escapes text for a Markdown table cell. */
function cell(text: string): string {
  return text.replaceAll('|', '\\|');
}

/** `SOURCES.md` for the envelope folder: one row per fixture. */
export function envelopeSourcesFixture(
  list: readonly EnvelopeCase[] = envelopeCases,
  invalidList: readonly EnvelopeInvalidCase[] = envelopeInvalidCases,
): Fixture {
  const lines = [
    '<!-- Generated by `pnpm fixtures` from packages/x12-834-faker/src/envelope-fixtures.ts. Do not edit. -->',
    '',
    '# Sources: envelope',
    '',
    'Where every file in this folder came from. A file that isn’t listed here doesn’t belong here ([fixtures/README.md](../../README.md)).',
    '',
    'These files test what doesn’t depend on the transaction set: ISA, GS and ST envelopes, delimiters, control numbers and line layouts. Every file is synthetic, written for edigami by `@edigami/x12-834-faker`; no part of it comes from an outside source. Each transaction set is the 834 body of a scenario in [`../834/005010X220A1/`](../834/005010X220A1/SOURCES.md). Each `.x12` file has a `.truth.json` next to it with its delimiters, layout and every control number and count.',
    '',
    '| File | What it shows | Tags | Bodies from | Source |',
    '| --- | --- | --- | --- | --- |',
  ];
  for (const c of list) {
    const file = `valid/${c.id}.x12`;
    const bodies = c.groups
      .map((ids) => ids.map((id) => `\`${id}\``).join(', '))
      .join('; ');
    const row = [
      `[\`${file}\`](${file})`,
      cell(c.description),
      c.tags.map((t) => `\`${t}\``).join(', '),
      bodies,
      'synthetic, written for edigami',
    ];
    lines.push(`| ${row.join(' | ')} |`);
  }
  lines.push(
    '',
    '## Invalid files',
    '',
    'Each file in `invalid/` is a valid file above with one value broken after rendering, with the end of the file cut off, or with a UTF-8 BOM in front. Its `.error.json` records the error a parser should report: the kind, the segment and element, and the expected and actual values. `pnpm fixtures:check` checks that pyx12 rejects the file for that reason.',
    '',
    '| File | What is broken | Error | Based on | Source |',
    '| --- | --- | --- | --- | --- |',
  );
  for (const c of invalidList) {
    const file = `invalid/${c.id}.x12`;
    const { error } = envelopeBreaksOf(c);
    const row = [
      `[\`${file}\`](${file})`,
      cell(c.description),
      errorCell(error),
      `[\`${c.base}\`](valid/${c.base}.x12)`,
      'synthetic, written for edigami',
    ];
    lines.push(`| ${row.join(' | ')} |`);
  }
  lines.push('');
  return { path: `${envelopeFolder}/SOURCES.md`, content: lines.join('\n') };
}

/**
 * Every envelope fixture: each valid case's `.x12` and `.truth.json`, each
 * invalid case's `.x12` and `.error.json`, then `SOURCES.md`.
 */
export function envelopeFixtures(): Fixture[] {
  return [
    ...envelopeCases.flatMap((c) => {
      const segments = envelopeSegments(c);
      return [
        {
          path: `${envelopeFolder}/valid/${c.id}.x12`,
          content: serialize(segments, c.delimiters, c.layout),
        },
        {
          path: `${envelopeFolder}/valid/${c.id}.truth.json`,
          content: `${JSON.stringify(envelopeTruthOf(c, segments), null, 2)}\n`,
        },
      ];
    }),
    ...envelopeInvalidCases.flatMap(envelopeInvalidFixtures),
    envelopeSourcesFixture(),
  ];
}
