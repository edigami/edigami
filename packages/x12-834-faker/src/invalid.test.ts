import { describe, expect, it } from 'vitest';
import {
  type ExpectedError,
  expectedErrorSchemaVersion,
  formatExpectedError,
  type InvalidCase,
  invalidFixtures,
} from './invalid.ts';
import { setElement } from './mutate.ts';
import { render834 } from './render.ts';
import { scenarios } from './scenarios/index.ts';
import { defaultDelimiters, linePerSegment } from './segment.ts';
import { serialize } from './serialize.ts';

const scenario = scenarios.find((s) => s.id === 'add-subscriber-alone');
if (scenario === undefined) {
  throw new Error('add-subscriber-alone is not registered');
}
const segments = render834(scenario.build());
const se = segments.find((s) => s.id === 'SE');
const seCount = Number(se?.elements[0]);

const wrongSe01: InvalidCase = {
  folder: 'fixtures/x12/envelope',
  id: 'se-count-too-high',
  description: 'SE01 is one more than the segments from ST to SE.',
  tags: ['se-count'],
  segments,
  mutations: [setElement({ id: 'SE' }, 1, String(seCount + 1))],
  delimiters: defaultDelimiters,
  layout: linePerSegment,
  error: {
    kind: 'se-count-mismatch',
    segment: 'SE',
    element: 'SE01',
    expected: seCount,
    actual: seCount + 1,
  },
};

describe('invalidFixtures', () => {
  const [x12, error] = invalidFixtures(wrongSe01);

  it('writes the .x12 file and its .error.json under invalid/', () => {
    expect(x12.path).toBe(
      'fixtures/x12/envelope/invalid/se-count-too-high.x12',
    );
    expect(error.path).toBe(
      'fixtures/x12/envelope/invalid/se-count-too-high.error.json',
    );
  });

  it('writes the valid file with only the mutation changed', () => {
    const valid = serialize(segments, defaultDelimiters, linePerSegment);
    const validLines = valid.split('\n');
    const lines = x12.content.split('\n');
    expect(lines).toHaveLength(validLines.length);
    const changed = lines.flatMap((line, i) =>
      line === validLines[i] ? [] : [line],
    );
    expect(changed).toEqual([`SE*${seCount + 1}*0001~`]);
  });

  it('records the expected error with the fixture metadata', () => {
    const parsed = JSON.parse(error.content) as ExpectedError;
    expect(parsed).toEqual({
      schemaVersion: expectedErrorSchemaVersion,
      fixture: {
        id: 'se-count-too-high',
        description: 'SE01 is one more than the segments from ST to SE.',
        tags: ['se-count'],
      },
      error: {
        kind: 'se-count-mismatch',
        segment: 'SE',
        element: 'SE01',
        expected: seCount,
        actual: seCount + 1,
      },
    });
    expect(error.content).toBe(formatExpectedError(parsed));
  });

  it('refuses a case without mutations', () => {
    expect(() => invalidFixtures({ ...wrongSe01, mutations: [] })).toThrow(
      /no mutations/,
    );
  });

  it('refuses mutations that leave the file as it was', () => {
    expect(() =>
      invalidFixtures({
        ...wrongSe01,
        mutations: [setElement({ id: 'SE' }, 1, String(seCount))],
      }),
    ).toThrow(/don't change the file/);
  });

  describe('with a cut', () => {
    const valid = serialize(segments, defaultDelimiters, linePerSegment);
    const truncated: InvalidCase = {
      ...wrongSe01,
      id: 'truncated',
      mutations: [],
      cut: 5,
      error: {
        kind: 'truncated',
        segment: 'IEA',
        expected: valid.length,
        actual: valid.length - 5,
      },
    };

    it('cuts the bytes off the end of the valid file', () => {
      const [cut] = invalidFixtures(truncated);
      expect(cut.content).toBe(valid.slice(0, -5));
    });

    it('cuts after the mutations', () => {
      const [cut] = invalidFixtures({
        ...truncated,
        mutations: wrongSe01.mutations,
      });
      expect(cut.content).toBe(x12.content.slice(0, -5));
    });

    it.each([0, -1, 1.5, valid.length])('refuses a cut of %d', (n) => {
      expect(() => invalidFixtures({ ...truncated, cut: n })).toThrow(
        /must be 1 to/,
      );
    });
  });

  describe('with a BOM', () => {
    const valid = serialize(segments, defaultDelimiters, linePerSegment);
    const bom: InvalidCase = {
      ...wrongSe01,
      id: 'bom',
      mutations: [],
      bom: true,
      error: {
        kind: 'bom',
        segment: 'ISA',
        expected: 'ISA',
        actual: 'EF BB BF',
      },
    };

    it('puts a BOM in front of the valid file', () => {
      const [file] = invalidFixtures(bom);
      expect(file.content).toBe(`\uFEFF${valid}`);
    });

    it('puts it in front after the mutations and the cut', () => {
      const [file] = invalidFixtures({
        ...bom,
        mutations: wrongSe01.mutations,
        cut: 5,
      });
      expect(file.content).toBe(`\uFEFF${x12.content.slice(0, -5)}`);
    });

    it('refuses a layout that already has a BOM', () => {
      expect(() =>
        invalidFixtures({ ...bom, layout: { ...linePerSegment, bom: true } }),
      ).toThrow(/already has a BOM/);
    });
  });
});

describe('formatExpectedError', () => {
  it('writes two-space JSON with a final newline', () => {
    const text = formatExpectedError({
      schemaVersion: 1,
      fixture: { id: 'x', description: 'd', tags: [] },
      error: {
        kind: 'group-control-number-mismatch',
        segment: 'GE',
        expected: '1',
        actual: '2',
      },
    });
    expect(text.endsWith('}\n')).toBe(true);
    expect(text).toContain('\n  "schemaVersion": 1,');
  });
});
