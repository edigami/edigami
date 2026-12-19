// The many-seed property test (RFC 00002, decision 10B), Vitest half: every
// scenario built with `propertySeedCount` seeds, each checked against the
// business rules and the invariants below. pyx12 checks the same files in
// one batch (`pnpm fixtures:seeds`, then `pnpm fixtures:check`; seeds.ts
// says how often).
import { describe, expect, it } from 'vitest';
import { scenarioFixture } from './fixtures.ts';
import { checkRules } from './rules.ts';
import { scenarios } from './scenarios/index.ts';
import {
  propertySeedCount,
  seededFixture,
  seededFixtures,
  seedsIn,
} from './seeds.ts';
import { truthOf } from './truth.ts';

const seeds = seedsIn({ from: 1, count: propertySeedCount });

/** The scenarios that pin every value, so every seed gives the same file. */
const fullyPinned = [
  'add-subscriber-alone',
  'add-subscriber-alone-delta-care',
  'add-subscriber-alone-udp',
  'wahbe-add-subscriber',
  'wahbe-reinstate-subscriber',
  'ihcp-add-subscriber',
  'bci-add-subscriber',
  'apex-add-subscriber',
];

/** The segments of a file laid out like the fixtures: `*`, `:`, `~` and LF. */
function segmentsOf(text: string): string[][] {
  expect(text.endsWith('~\n')).toBe(true);
  return text
    .slice(0, -2)
    .split('~\n')
    .map((line) => line.split('*'));
}

/** The envelope's counts and control numbers that don't hold in `text`. */
function envelopeProblems(text: string): string[] {
  const problems: string[] = [];
  const segments = segmentsOf(text);
  const find = (id: string) => segments.filter((s) => s[0] === id);
  const [isa] = find('ISA');
  const [gs] = find('GS');
  const [ge] = find('GE');
  const [iea] = find('IEA');
  const sts = find('ST');
  const ses = find('SE');
  if (!isa || !gs || !ge || !iea || sts.length !== 1 || ses.length !== 1) {
    return ['not one ISA, GS, ST, SE, GE and IEA'];
  }
  const st = sts[0] as string[];
  const se = ses[0] as string[];
  const stAt = segments.indexOf(st);
  const seAt = segments.indexOf(se);
  if (text.indexOf('~') !== 105) problems.push('ISA is not 106 characters');
  if (se[1] !== String(seAt - stAt + 1)) problems.push(`SE01 is ${se[1]}`);
  if (se[2] !== st[2]) problems.push('SE02 differs from ST02');
  if (ge[1] !== '1') problems.push(`GE01 is ${ge[1]}`);
  if (ge[2] !== gs[6]) problems.push('GE02 differs from GS06');
  if (iea[1] !== '1') problems.push(`IEA01 is ${iea[1]}`);
  if (iea[2] !== isa[13]) problems.push('IEA02 differs from ISA13');
  for (const s of segments) {
    if (s.at(-1) === '') problems.push(`${s[0]} ends with an empty element`);
  }
  return problems;
}

describe('seed ranges', () => {
  it('lists count seeds from the first', () => {
    expect(seedsIn({ from: 1, count: 3 })).toEqual([1, 2, 3]);
    expect(seedsIn({ from: 7, count: 0 })).toEqual([]);
    expect(seedsIn({ from: 0xfffffffe, count: 2 })).toEqual([
      0xfffffffe, 0xffffffff,
    ]);
  });

  it('refuses a range that is not whole numbers within 32 bits', () => {
    expect(() => seedsIn({ from: 1.5, count: 2 })).toThrow(/whole numbers/);
    expect(() => seedsIn({ from: 1, count: -1 })).toThrow(/whole numbers/);
    expect(() => seedsIn({ from: Number.NaN, count: 1 })).toThrow(
      /whole numbers/,
    );
    expect(() => seedsIn({ from: -1, count: 1 })).toThrow(/2\^32/);
    expect(() => seedsIn({ from: 0xffffffff, count: 2 })).toThrow(/2\^32/);
  });
});

describe.each(scenarios)('many seeds: $id', (s) => {
  const files = seeds.map((seed) => ({ seed, ...seededFixture(s, seed) }));

  it('builds with every seed, within the business rules', () => {
    // `.build()` already throws on a broken rule; this states it again.
    for (const { seed } of files) {
      expect(() =>
        checkRules(s.build(seed), s.profiles.sender.name),
      ).not.toThrow();
    }
  });

  it('gives the same bytes for the same seed', () => {
    for (const { seed, content } of files) {
      expect(seededFixture(s, seed).content).toBe(content);
    }
  });

  it('gives the committed fixture for the scenario’s own seed', () => {
    expect(seededFixture(s, s.seed).content).toBe(scenarioFixture(s).content);
  });

  it('keeps the envelope’s counts and control numbers right', () => {
    const wrong = files.flatMap(({ seed, content }) =>
      envelopeProblems(content).map((p) => `seed ${seed}: ${p}`),
    );
    expect(wrong).toEqual([]);
  });

  it('writes only printable ASCII and line feeds', () => {
    const wrong = files
      .filter(({ content }) => !/^[\x20-\x7e\n]*$/.test(content))
      .map(({ seed }) => seed);
    expect(wrong).toEqual([]);
  });

  it('builds a model that survives JSON, as its truth file must', () => {
    for (const { seed } of files.filter((_, i) => i % 50 === 0)) {
      const truth = truthOf(s, s.build(seed));
      expect(JSON.parse(JSON.stringify(truth))).toEqual(truth);
    }
  });

  it('gives a different file for every seed, unless it pins every value', () => {
    const distinct = new Set(files.map((f) => f.content)).size;
    // `add-subscriber-alone` pins every value (step 8's fixture), and so do
    // its DeltaCare and UDP combinations, `wahbe-add-subscriber`,
    // `ihcp-add-subscriber`, `bci-add-subscriber` and `apex-add-subscriber`.
    expect(distinct).toBe(fullyPinned.includes(s.id) ? 1 : seeds.length);
  });
});

describe('seeded fixtures', () => {
  it('names each file by scenario and seed, under valid/', () => {
    const [first] = scenarios;
    expect(first).toBeDefined();
    if (first === undefined) return;
    expect(seededFixture(first, 42).path).toBe(`valid/${first.id}.seed-42.x12`);
  });

  it('writes each scenario once per seed, and a fully pinned one once', () => {
    const files = seededFixtures({ from: 1, count: 3 });
    expect(files).toHaveLength(
      3 * (scenarios.length - fullyPinned.length) + fullyPinned.length,
    );
    expect(files.map((f) => f.path)).toContain(
      'valid/add-subscriber-alone.seed-1.x12',
    );
    expect(files.map((f) => f.path)).not.toContain(
      'valid/add-subscriber-alone.seed-2.x12',
    );
    expect(new Set(files.map((f) => f.path)).size).toBe(files.length);
  });
});
