import { describe, expect, it } from 'vitest';
import { scenarioFixture } from './fixtures.ts';
import type { ExpectedError } from './invalid.ts';
import {
  type GuideInvalidCase,
  guideInvalidBase,
  guideInvalidCases,
  guideInvalidFixtures,
} from './invalid-834-fixtures.ts';
import type { Scenario } from './scenario.ts';
import { scenarios } from './scenarios/index.ts';

/** The valid file a case breaks, one line per segment. */
const validLines = (c: GuideInvalidCase): string[] =>
  scenarioFixture(
    scenarios.find((s) => s.id === c.base) as Scenario,
  ).content.split('\n');

const errorOf = (c: GuideInvalidCase): ExpectedError =>
  JSON.parse(guideInvalidFixtures(c)[1].content) as ExpectedError;

const ofKind = (kind: string) =>
  guideInvalidCases.filter(
    (c) => c.breaks(guideInvalidBase(c)).error.kind === kind,
  );

describe('invalid 834 fixtures', () => {
  it('has distinct ids, none shared with a scenario', () => {
    const ids = guideInvalidCases.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(scenarios.map((s) => s.id)).not.toContain(id);
    }
  });

  // The HCA employer carriers plan, step 23: a segment the guide doesn't
  // define, and a code value outside its list.
  it('covers both kinds, with a non-X12 segment and an X12 one', () => {
    expect(
      new Set(
        guideInvalidCases.map((c) => c.breaks(guideInvalidBase(c)).error.kind),
      ),
    ).toEqual(new Set(['unknown-segment', 'invalid-code']));
    expect(
      new Set(ofKind('unknown-segment').map((c) => errorOf(c).error.actual)),
    ).toEqual(new Set(['ZZZ', 'CLM']));
  });

  it.each(guideInvalidCases)('$id: writes its files under invalid/', (c) => {
    const [x12, sidecar] = guideInvalidFixtures(c);
    expect(x12.path).toBe(`fixtures/x12/834/005010X220A1/invalid/${c.id}.x12`);
    expect(sidecar.path).toBe(
      `fixtures/x12/834/005010X220A1/invalid/${c.id}.error.json`,
    );
    expect(errorOf(c).fixture).toEqual({
      id: c.id,
      description: c.description,
      tags: c.tags,
    });
  });

  it.each(ofKind('invalid-code'))(
    '$id: changes one element of its base, from the recorded code to the recorded value',
    (c) => {
      const before = validLines(c).map((l) => l.split(/[*~]/));
      const after = guideInvalidFixtures(c)[0]
        .content.split('\n')
        .map((l) => l.split(/[*~]/));
      expect(after.length).toBe(before.length);
      const changed = after.flatMap((s, i) =>
        s.flatMap((value, j) =>
          value === before[i]?.[j]
            ? []
            : [{ segment: s[0], j, was: before[i]?.[j], value }],
        ),
      );
      const { error } = errorOf(c);
      expect(changed).toEqual([
        {
          segment: error.segment,
          j: Number(error.element?.slice(-2)),
          was: String(error.expected),
          value: String(error.actual),
        },
      ]);
    },
  );

  it.each(ofKind('unknown-segment'))(
    '$id: inserts one segment before the recorded one and counts it in SE01',
    (c) => {
      const before = validLines(c);
      const after = guideInvalidFixtures(c)[0].content.split('\n');
      const { error } = errorOf(c);
      const at = after.findIndex((l) => l.startsWith(`${error.actual}*`));
      expect(at).toBeGreaterThan(0);
      expect(after[at + 1]?.startsWith(`${error.expected}*`)).toBe(true);
      const se = (lines: string[]) =>
        Number(lines.find((l) => l.startsWith('SE*'))?.split('*')[1]);
      expect(se(after)).toBe(se(before) + 1);
      const rest = after.filter((_, i) => i !== at);
      expect(rest.filter((l) => !l.startsWith('SE*'))).toEqual(
        before.filter((l) => !l.startsWith('SE*')),
      );
    },
  );

  it('refuses an unknown scenario', () => {
    const c = {
      ...(guideInvalidCases[0] as GuideInvalidCase),
      base: 'no-such',
    };
    expect(() => guideInvalidFixtures(c)).toThrow(/unknown scenario 'no-such'/);
  });
});
