import { describe, expect, it } from 'vitest';
import {
  type EnvelopeCase,
  envelopeBreaksOf,
  envelopeCases,
  envelopeFixtures,
  envelopeInvalidCases,
  envelopeInvalidFixtures,
  envelopeSegments,
  envelopeTruthOf,
} from './envelope-fixtures.ts';
import type { ExpectedError } from './invalid.ts';

const content = (c: EnvelopeCase): string => {
  const found = envelopeFixtures().find((f) =>
    f.path.endsWith(`/valid/${c.id}.x12`),
  );
  if (found === undefined) {
    throw new Error(`no file for ${c.id}`);
  }
  return found.content;
};

/** Splits a file into segments the way a reader would: from the ISA alone. */
const read = (text: string): string[][] => {
  const element = text[3] as string;
  const terminator = text[105] as string;
  return text
    .split(terminator)
    .map((s) => s.replace(/^\r?\n/, ''))
    .filter((s) => s !== '')
    .map((s) => s.split(element));
};

describe('envelope fixtures', () => {
  it('has 8–10 files with distinct ids (RFC 00001)', () => {
    expect(envelopeCases.length).toBeGreaterThanOrEqual(8);
    expect(envelopeCases.length).toBeLessThanOrEqual(10);
    const ids = envelopeCases.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  // RFC 00001, coverage: several GS, several ST, other delimiters, ISA11
  // values, one line and one per line.
  it('covers every envelope area', () => {
    const tags = new Set(envelopeCases.flatMap((c) => c.tags));
    for (const tag of [
      'several-groups',
      'several-sets',
      'other-delimiters',
      'isa11',
      'one-line',
      'lf',
      'crlf',
    ]) {
      expect(tags, tag).toContain(tag);
    }
    const repetitions = new Set(
      envelopeCases.map((c) => c.delimiters.repetition),
    );
    expect(repetitions.size).toBeGreaterThanOrEqual(3);
  });

  it.each(envelopeCases)('$id: the ISA declares its delimiters', (c) => {
    const text = content(c);
    expect(text.startsWith('ISA')).toBe(true);
    expect(text[3]).toBe(c.delimiters.element);
    expect(text[82]).toBe(c.delimiters.repetition); // ISA11
    expect(text[104]).toBe(c.delimiters.component); // ISA16
    expect(text[105]).toBe(c.delimiters.segment);
  });

  it.each(envelopeCases)('$id: follows its layout, with no BOM', (c) => {
    const text = content(c);
    const t = c.delimiters.segment;
    expect(text.charCodeAt(0)).not.toBe(0xfeff);
    const after = { none: '', lf: '\n', crlf: '\r\n' }[c.layout.newline];
    const segments = read(text).length;
    expect(text.split(t + after).length - 1).toBe(segments);
    if (c.layout.newline === 'none') {
      expect(text).not.toMatch(/[\r\n]/);
    } else if (c.layout.newline === 'lf') {
      expect(text).not.toContain('\r');
    }
  });

  it.each(envelopeCases)('$id: counts and control numbers match', (c) => {
    const segments = read(content(c));
    const ids = segments.map((s) => s[0]);
    const isa = segments[0] as string[];
    const iea = segments.at(-1) as string[];
    const gs = segments.filter((s) => s[0] === 'GS');
    const ge = segments.filter((s) => s[0] === 'GE');
    const st = segments.filter((s) => s[0] === 'ST');
    const se = segments.filter((s) => s[0] === 'SE');

    expect(ids[0]).toBe('ISA');
    expect(ids.at(-1)).toBe('IEA');
    expect(iea[1]).toBe(String(c.groups.length));
    expect(iea[2]).toBe(isa[13]);
    expect(gs.map((s) => s[6])).toEqual(c.groups.map((_, g) => String(g + 1)));
    expect(ge.map((s) => s[2])).toEqual(gs.map((s) => s[6]));
    expect(ge.map((s) => s[1])).toEqual(c.groups.map((g) => String(g.length)));
    const sets = c.groups.flat().length;
    expect(st.map((s) => s[2])).toEqual(
      Array.from({ length: sets }, (_, i) => String(i + 1).padStart(4, '0')),
    );
    expect(se.map((s) => s[2])).toEqual(st.map((s) => s[2]));
    // SE01 counts ST to SE, both included.
    se.forEach((s, i) => {
      const from = segments.indexOf(st[i] as string[]);
      const to = segments.indexOf(s);
      expect(Number(s[1])).toBe(to - from + 1);
    });
  });

  it.each(envelopeCases)('$id: the truth records what the file has', (c) => {
    const truth = envelopeTruthOf(c);
    const segments = read(content(c));
    const isa = segments[0] as string[];
    expect(truth.interchange.controlNumber).toBe(isa[13]);
    expect(truth.delimiters).toEqual(c.delimiters);
    expect(truth.layout).toEqual(c.layout);
    expect(
      truth.groups.map((g) => g.transactionSets.map((s) => s.scenario)),
    ).toEqual(c.groups);
    const se = segments.filter((s) => s[0] === 'SE');
    expect(
      truth.groups.flatMap((g) =>
        g.transactionSets.map((s) => [String(s.segmentCount), s.controlNumber]),
      ),
    ).toEqual(se.map((s) => [s[1], s[2]]));
  });

  it('tells sets apart by BGN02', () => {
    for (const c of envelopeCases) {
      const bgn = read(content(c)).filter((s) => s[0] === 'BGN');
      expect(new Set(bgn.map((s) => s[2])).size, c.id).toBe(bgn.length);
    }
  });

  it('refuses an unknown scenario', () => {
    const c = { ...(envelopeCases[0] as EnvelopeCase), groups: [['no-such']] };
    expect(() => envelopeSegments(c)).toThrow(/unknown scenario 'no-such'/);
  });
});

describe('invalid envelope fixtures', () => {
  const baseOf = (id: string): EnvelopeCase =>
    envelopeCases.find((c) => c.id === id) as EnvelopeCase;
  const changing = envelopeInvalidCases.filter((c) => {
    const { cut, bom } = envelopeBreaksOf(c);
    return cut === undefined && bom === undefined;
  });
  const cutting = envelopeInvalidCases.filter(
    (c) => envelopeBreaksOf(c).cut !== undefined,
  );
  const withBom = envelopeInvalidCases.filter(
    (c) => envelopeBreaksOf(c).bom === true,
  );

  it('has cases that change an element, cut the file or add a BOM', () => {
    expect(changing.length).toBeGreaterThan(0);
    expect(cutting.length).toBeGreaterThan(0);
    expect(withBom.length).toBeGreaterThan(0);
    expect(changing.length + cutting.length + withBom.length).toBe(
      envelopeInvalidCases.length,
    );
  });

  it('has distinct ids, none shared with a valid file', () => {
    const ids = envelopeInvalidCases.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(envelopeCases.map((c) => c.id)).not.toContain(id);
    }
  });

  // RFC 00002, section 15: wrong SE01 and mismatched control numbers; the
  // HCA employer carriers plan, steps 20–22 and 24: wrong GE01 and IEA01,
  // mismatched ISA13/IEA02 and ST02/SE02, a file cut off, and a UTF-8 BOM.
  // The guide's own errors (unknown segment, invalid code) are in
  // invalid-834-fixtures.ts.
  it('covers every envelope kind', () => {
    const kinds = envelopeInvalidCases.map(
      (c) => envelopeBreaksOf(c).error.kind,
    );
    expect(new Set(kinds)).toEqual(
      new Set([
        'se-count-mismatch',
        'ge-count-mismatch',
        'iea-count-mismatch',
        'interchange-control-number-mismatch',
        'group-control-number-mismatch',
        'transaction-control-number-mismatch',
        'truncated',
        'bom',
      ]),
    );
  });

  it.each(changing)(
    '$id: changes one element of its base, to the recorded value',
    (c) => {
      const base = baseOf(c.base);
      const [x12, sidecar] = envelopeInvalidFixtures(c);
      expect(x12.path).toBe(`fixtures/x12/envelope/invalid/${c.id}.x12`);
      expect(sidecar.path).toBe(
        `fixtures/x12/envelope/invalid/${c.id}.error.json`,
      );
      const before = read(content(base));
      const after = read(x12.content);
      expect(after.length).toBe(before.length);
      const changed = after.flatMap((s, i) =>
        s.flatMap((value, j) =>
          value === before[i]?.[j] ? [] : [{ segment: s[0], j, value }],
        ),
      );
      const expected = JSON.parse(sidecar.content) as ExpectedError;
      const { error } = expected;
      expect(changed).toEqual([
        {
          segment: error.segment,
          j: Number(error.element?.slice(-2)),
          value: String(error.actual),
        },
      ]);
      const was = before.flatMap((s, i) =>
        s.flatMap((value, j) => (value === after[i]?.[j] ? [] : [value])),
      );
      expect(was).toEqual([String(error.expected)]);
      expect(expected.fixture).toEqual({
        id: c.id,
        description: c.description,
        tags: c.tags,
      });
    },
  );

  it.each(changing)('$id: keeps its base’s layout', (c) => {
    const base = baseOf(c.base);
    const [x12, sidecar] = envelopeInvalidFixtures(c);
    const text = content(base);
    // Only the changed value's width moves the length.
    const { error } = JSON.parse(sidecar.content) as ExpectedError;
    expect(x12.content.length - text.length).toBe(
      String(error.actual).length - String(error.expected).length,
    );
    expect(x12.content.replace(/[^\r\n]/g, '')).toBe(
      text.replace(/[^\r\n]/g, ''),
    );
  });

  it.each(cutting)(
    '$id: is its base cut off inside the IEA, at the recorded byte',
    (c) => {
      const text = content(baseOf(c.base));
      const [x12, sidecar] = envelopeInvalidFixtures(c);
      const { error } = JSON.parse(sidecar.content) as ExpectedError;
      expect(error.expected).toBe(text.length);
      expect(x12.content).toBe(text.slice(0, Number(error.actual)));
      expect(x12.content.length).toBeGreaterThanOrEqual(
        text.lastIndexOf('IEA'),
      );
      expect(x12.content.length).toBeLessThan(text.trimEnd().length);
    },
  );

  it.each(withBom)(
    '$id: is its base with a UTF-8 BOM in front, and nothing else',
    (c) => {
      const text = content(baseOf(c.base));
      const [x12, sidecar] = envelopeInvalidFixtures(c);
      expect(x12.content).toBe(`\uFEFF${text}`);
      expect(Buffer.from(x12.content, 'utf8').subarray(0, 6)).toEqual(
        Buffer.from([0xef, 0xbb, 0xbf, 0x49, 0x53, 0x41]),
      );
      const { error } = JSON.parse(sidecar.content) as ExpectedError;
      expect(error).toEqual({
        kind: 'bom',
        segment: 'ISA',
        expected: 'ISA',
        actual: 'EF BB BF',
      });
    },
  );

  it('refuses an unknown base', () => {
    const c = { ...envelopeInvalidCases[0], base: 'no-such' };
    expect(() => envelopeInvalidFixtures(c as never)).toThrow(
      /unknown case 'no-such'/,
    );
  });
});
