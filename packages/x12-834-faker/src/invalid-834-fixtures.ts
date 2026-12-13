// The invalid 834 fixtures in `fixtures/x12/834/005010X220A1/invalid/` (RFC
// 00001, coverage): a registered scenario's valid file with one thing broken
// that only the implementation guide can tell: a segment it doesn't define,
// or a code value outside an element's list. The envelope's own errors are in
// envelope-fixtures.ts.
//
// Each file is its scenario's valid file, broken after rendering (mutate.ts),
// with a `.error.json` (an `ExpectedError`, invalid.ts) instead of a truth;
// `pnpm fixtures:check` checks that pyx12 rejects it for that reason.

import type { Fixture } from './fixture.ts';
import { guideFolder } from './fixture.ts';
import { type ErrorRecord, invalidFixtures } from './invalid.ts';
import {
  findSegment,
  insertAfter,
  type Mutation,
  setElement,
} from './mutate.ts';
import { render834 } from './render.ts';
import type { Scenario } from './scenario.ts';
import { scenarios } from './scenarios/index.ts';
import {
  defaultDelimiters,
  type Element,
  linePerSegment,
  type Segment,
} from './segment.ts';

/** One invalid 834 fixture: a scenario's valid file with one thing broken. */
export interface GuideInvalidCase {
  /** Kebab case; also the file name. */
  readonly id: string;
  /** One sentence: what is broken. */
  readonly description: string;
  readonly tags: readonly string[];
  /** The id of the registered scenario it breaks. */
  readonly base: string;
  /**
   * What breaks the scenario's segments, and the error a parser should
   * report. Reads the expected value from the valid segments, so it can't
   * drift.
   */
  readonly breaks: (segments: readonly Segment[]) => {
    readonly mutations: readonly Mutation[];
    readonly error: ErrorRecord;
  };
}

/**
 * A segment the guide doesn't define, inserted after the `nth` `after`
 * segment. SE01 counts it, so the set's count stays right and the unknown
 * segment is the only error. The error records the inserted ID and the ID
 * the valid file has at that spot.
 */
function unknownSegment(
  segment: Segment,
  after: string,
  nth = 1,
): GuideInvalidCase['breaks'] {
  return (segments) => {
    const at = findSegment(segments, { id: after, nth });
    const next = segments[at + 1] as Segment;
    const se = segments[findSegment(segments, { id: 'SE' })] as Segment;
    return {
      mutations: [
        insertAfter({ id: after, nth }, segment),
        setElement({ id: 'SE' }, 1, String(Number(se.elements[0]) + 1)),
      ],
      error: {
        kind: 'unknown-segment',
        segment: segment.id,
        expected: next.id,
        actual: segment.id,
      },
    };
  };
}

/**
 * Element `position` (1-based) of the `nth` `id` segment set to `code`, a
 * value outside the element's code list.
 */
function invalidCode(
  id: string,
  nth: number,
  position: number,
  code: string,
): GuideInvalidCase['breaks'] {
  return (segments) => {
    const segment = segments[findSegment(segments, { id, nth })] as Segment;
    const expected = segment.elements[position - 1] as Element;
    if (typeof expected !== 'string') {
      throw new RangeError(`${id}${position} is a composite, not a code`);
    }
    return {
      mutations: [setElement({ id, nth }, position, code)],
      error: {
        kind: 'invalid-code',
        segment: id,
        element: `${id}${String(position).padStart(2, '0')}`,
        expected,
        actual: code,
      },
    };
  };
}

/** Every invalid 834 fixture, in the order `SOURCES.md` lists them. */
export const guideInvalidCases: readonly GuideInvalidCase[] = [
  {
    id: 'unknown-segment-in-header',
    description:
      'A ZZZ segment, which isn’t an X12 segment at all, follows the BGN in the header.',
    tags: ['unknown-segment', 'header'],
    base: 'add-subscriber-alone',
    breaks: unknownSegment({ id: 'ZZZ', elements: ['1'] }, 'BGN'),
  },
  {
    id: 'unknown-segment-in-member',
    description:
      'A ZZZ segment, which isn’t an X12 segment at all, follows the subscriber’s DMG in loop 2100A.',
    tags: ['unknown-segment', 'subscriber'],
    base: 'add-subscriber-alone',
    breaks: unknownSegment({ id: 'ZZZ', elements: ['1'] }, 'DMG'),
  },
  {
    id: 'unknown-segment-clm-in-dependent',
    description:
      'A CLM segment, which the 837 defines but the 834 guide doesn’t, follows the spouse’s DMG in loop 2100A.',
    tags: ['unknown-segment', 'dependent'],
    base: 'add-subscriber-with-dependents',
    breaks: unknownSegment(
      { id: 'CLM', elements: ['EDIGAMI-CLAIM-1', '100'] },
      'DMG',
      2,
    ),
  },
  {
    id: 'invalid-code-ins03',
    description:
      'INS03, the maintenance type, is 999, which isn’t in its code list.',
    tags: ['invalid-code', 'subscriber'],
    base: 'add-subscriber-alone',
    breaks: invalidCode('INS', 1, 3, '999'),
  },
  {
    id: 'invalid-code-hd03-second-coverage',
    description:
      'The subscriber’s second HD03, the insurance line, is XYZ, which isn’t in its code list.',
    tags: ['invalid-code', 'coverage', 'several-coverages'],
    base: 'change-subscriber-plan',
    breaks: invalidCode('HD', 2, 3, 'XYZ'),
  },
  {
    id: 'invalid-code-bgn08',
    description:
      'BGN08, the action code, is 9, which isn’t in its code list, in a full file.',
    tags: ['invalid-code', 'header', 'audit'],
    base: 'monthly-audit',
    breaks: invalidCode('BGN', 1, 8, '9'),
  },
  {
    id: 'invalid-code-dmg03-dependent',
    description:
      'The first child’s DMG03, the gender code, is X, which isn’t in its code list.',
    tags: ['invalid-code', 'dependent'],
    base: 'add-subscriber-with-dependents',
    breaks: invalidCode('DMG', 3, 3, 'X'),
  },
];

function scenarioById(id: string): Scenario {
  const found = scenarios.find((s) => s.id === id);
  if (found === undefined) {
    throw new Error(`invalid 834 fixture breaks unknown scenario '${id}'`);
  }
  return found;
}

/** The valid segments of one case's scenario. */
export function guideInvalidBase(c: GuideInvalidCase): Segment[] {
  return render834(scenarioById(c.base).build());
}

/** The `.x12` file and `.error.json` of one invalid 834 case. */
export function guideInvalidFixtures(c: GuideInvalidCase): [Fixture, Fixture] {
  const segments = guideInvalidBase(c);
  const { mutations, error } = c.breaks(segments);
  return invalidFixtures({
    folder: guideFolder,
    id: c.id,
    description: c.description,
    tags: c.tags,
    segments,
    mutations,
    delimiters: defaultDelimiters,
    layout: linePerSegment,
    error,
  });
}
