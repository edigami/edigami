// A large file (RFC 00003, decision 9): a 10,000-member 834, built with the
// faker at test time and never written to disk, parses with no issue inside
// a time budget.
//
// The budget (the plan's G2) is about three times the local median, so a
// slow CI runner doesn't fail it. Measured 2026-12-14 on a developer laptop:
// the file is 2.4 MB, and the parse alone took a median of 193 ms over nine
// runs (190-194 ms), so the budget is 600 ms. Building and rendering the file
// are left out of the budget: they time the faker, not the parser.
//
// The budget holds for the fastest of three parses. One parse alone failed it
// when the whole suite ran, because other test files run in parallel workers
// and slow it down (805 and 737 ms, 2026-12-15); the fastest of three is the
// one least slowed, and a slower parser still fails it.
import {
  defaultDelimiters,
  hcaPebb,
  linePerSegment,
  plainDate,
  render834,
  serialize,
  Transaction834Builder,
  ump,
} from '@edigami/x12-834-faker';
import { describe, expect, it } from 'vitest';
import { tryParse } from './parse.ts';

const memberCount = 10_000;
const budgetMs = 600;
const runs = 3;

// Audit (030), notification only (XN), active: as the monthly full file
// sends every member (the faker's `monthly-audit` scenario).
const audit = {
  maintenanceType: '030',
  maintenanceReason: 'XN',
  benefitStatus: 'A',
} as const;
const family = {
  maintenanceType: '030',
  coverageLevel: 'FAM',
  start: plainDate(2024, 7, 1),
} as const;

/**
 * A monthly full file of `memberCount` members: households of an employee,
 * a spouse and two children, all on family coverage. The birth dates are
 * pinned, so every child is born after the parent and before the coverage.
 */
function largeFile(): string {
  const b = new Transaction834Builder({ sender: hcaPebb, receiver: ump });
  b.file({
    asOf: plainDate(2026, 12, 1),
    time: '0600',
    reference: 'EDIGAMI-LARGE',
    action: '4',
  });
  for (let household = 0; household < memberCount / 4; household++) {
    b.addSubscriber(
      { ...audit, demographics: { birthDate: plainDate(1981, 5, 22) } },
      (m) => m.addCoverage(family),
    )
      .addDependent({ ...audit, relationship: '01' }, (m) =>
        m.addCoverage(family),
      )
      .addDependent(
        {
          ...audit,
          relationship: '19',
          demographics: { birthDate: plainDate(2012, 3, 9) },
        },
        (m) => m.addCoverage(family),
      )
      .addDependent(
        {
          ...audit,
          relationship: '19',
          demographics: { birthDate: plainDate(2016, 10, 27) },
        },
        (m) => m.addCoverage(family),
      );
  }
  return serialize(render834(b.build()), defaultDelimiters, linePerSegment);
}

describe(`a ${memberCount.toLocaleString('en-US')}-member file`, () => {
  it(`parses with no issue in under ${budgetMs} ms, the fastest of ${runs} runs`, () => {
    const x12 = largeFile();
    const times: number[] = [];
    for (let run = 0; run < runs; run++) {
      const started = performance.now();
      const { value, issues } = tryParse(x12);
      times.push(performance.now() - started);
      expect(issues).toEqual([]);
      expect(value.transactionSets).toHaveLength(1);
      expect(value.transactionSets[0]?.members).toHaveLength(memberCount);
    }
    expect(Math.min(...times)).toBeLessThan(budgetMs);
  });
});
