// Many-seed property tests (RFC 00002, decision 10B): every scenario built
// with many seeds, not just its own. Each build runs the business rules
// (`.build()` throws on a violation); seeds.test.ts checks the invariants on
// the result, and `seeds-cli.ts` writes the files for one pyx12 batch.
//
// Cadence, from step 9's measurement and this step's (8 scenarios × 500
// seeds): building takes about 4 s in all, pyx12 about 57 ms per file, so
// 4,000 files take about 4 minutes. Vitest checks all 500 seeds on every
// pull request. pyx12 checks `prSeedCount` seeds per scenario on every pull
// request (about 25 s) and `propertySeedCount` nightly, each night from
// another first seed.
import type { Fixture } from './fixture.ts';
import { render834 } from './render.ts';
import type { Scenario } from './scenario.ts';
import { scenarios } from './scenarios/index.ts';
import { defaultDelimiters, linePerSegment } from './segment.ts';
import { serialize } from './serialize.ts';

/** Seeds per scenario in the full run: Vitest always, pyx12 nightly. */
export const propertySeedCount = 500;

/** Seeds per scenario pyx12 checks on every pull request. */
export const prSeedCount = 50;

/** Which seeds to build: `count` seeds from `from`, both whole numbers. */
export interface SeedRange {
  readonly from: number;
  readonly count: number;
}

/** The seeds in a range, in order. Refuses a range outside 0 to 2^32 − 1. */
export function seedsIn(range: SeedRange): number[] {
  const { from, count } = range;
  if (!Number.isInteger(from) || !Number.isInteger(count) || count < 0) {
    throw new Error(`seed range ${from} + ${count} isn't two whole numbers`);
  }
  if (from < 0 || from + count - 1 > 0xffffffff) {
    throw new Error(`seed range ${from} + ${count} isn't within 0 to 2^32 − 1`);
  }
  return Array.from({ length: count }, (_, i) => from + i);
}

/**
 * The `.x12` file for `scenario` built with `seed`, at
 * `valid/<id>.seed-<seed>.x12` under the folder the caller picks. Laid out
 * like the committed fixture, so only the seed differs.
 */
export function seededFixture(scenario: Scenario, seed: number): Fixture {
  return {
    path: `valid/${scenario.id}.seed-${seed}.x12`,
    content: serialize(
      render834(scenario.build(seed)),
      defaultDelimiters,
      linePerSegment,
    ),
  };
}

/**
 * Every scenario in `list`, built with every seed in `range`. A file the same
 * as an earlier one of its scenario is left out: a scenario that pins every
 * value (`add-subscriber-alone`) gives one file, not one per seed.
 */
export function seededFixtures(
  range: SeedRange,
  list: readonly Scenario[] = scenarios,
): Fixture[] {
  const seeds = seedsIn(range);
  return list.flatMap((s) => {
    const seen = new Set<string>();
    return seeds
      .map((seed) => seededFixture(s, seed))
      .filter((f) => !seen.has(f.content) && seen.add(f.content));
  });
}
