// Tests run on Node.js only, so they may use node:fs/promises;
// tsconfig.test.json gives them Node's types.
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  type IssueKind,
  issueKinds,
  X12Error,
  type X12Issue,
} from './index.ts';

const fixturesFolder = fileURLToPath(
  new URL('../../../fixtures/', import.meta.url),
);

const issue = (overrides: Partial<X12Issue> = {}): X12Issue => ({
  kind: 'invalid-code',
  severity: 'error',
  segment: 'HD',
  element: 'HD03',
  loop: '2300',
  allowed: ['HLT', 'DEN', 'VIS'],
  actual: 'XYZ',
  message: "XYZ isn't a valid insurance line code (HD03)",
  offset: 412,
  segmentNumber: 17,
  transactionSetSegmentNumber: 15,
  ...overrides,
});

describe('issueKinds', () => {
  it('lists every kind RFC 00003 names, once', () => {
    expect([...issueKinds].sort()).toEqual(
      [
        // The `.error.json` kinds.
        'se-count-mismatch',
        'ge-count-mismatch',
        'iea-count-mismatch',
        'interchange-control-number-mismatch',
        'group-control-number-mismatch',
        'transaction-control-number-mismatch',
        'unknown-segment',
        'invalid-code',
        'truncated',
        'bom',
        // The parser's own.
        'invalid-delimiters',
        'invalid-isa-length',
        'unsupported-version',
        'unsupported-loop',
        'invalid-date',
      ].sort(),
    );
  });

  it('holds every kind a fixture sidecar uses', async () => {
    const sidecars = (await readdir(fixturesFolder, { recursive: true }))
      .filter((path) => path.endsWith('.error.json'))
      .sort();
    expect(sidecars.length).toBeGreaterThan(0);

    const unknown: string[] = [];
    for (const path of sidecars) {
      const { error } = JSON.parse(
        await readFile(`${fixturesFolder}${path}`, 'utf8'),
      ) as { error: { kind: string } };
      if (!(issueKinds as readonly string[]).includes(error.kind)) {
        unknown.push(`${path}: ${error.kind}`);
      }
    }
    expect(unknown).toEqual([]);
  });

  it('is the IssueKind type', () => {
    expectTypeOf<(typeof issueKinds)[number]>().toEqualTypeOf<IssueKind>();
  });
});

describe('X12Issue', () => {
  it('is always an error in v1', () => {
    expectTypeOf<X12Issue['severity']>().toEqualTypeOf<'error'>();
  });

  it('leaves element, loop, expected, allowed and the set number optional', () => {
    const envelopeIssue: X12Issue = {
      kind: 'se-count-mismatch',
      severity: 'error',
      segment: 'SE',
      expected: 12,
      actual: 13,
      message: 'SE01 is 13, but the transaction set has 12 segments',
      offset: 300,
      segmentNumber: 16,
    };
    expect(envelopeIssue.element).toBeUndefined();
  });
});

describe('X12Error', () => {
  it('holds the whole issue list', () => {
    const issues = [
      issue(),
      issue({ kind: 'invalid-date', actual: '20261332' }),
    ];
    const error = new X12Error(issues);

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('X12Error');
    expect(error.issues).toEqual(issues);
  });

  it("uses one issue's message as its own", () => {
    expect(new X12Error([issue()]).message).toBe(
      "XYZ isn't a valid insurance line code (HD03)",
    );
  });

  it('counts the issues and quotes the first when there are several', () => {
    const error = new X12Error([issue(), issue({ actual: 'ABC' })]);
    expect(error.message).toBe(
      "2 issues; the first: XYZ isn't a valid insurance line code (HD03)",
    );
  });

  it('keeps its own copy of the list', () => {
    const issues = [issue()];
    const error = new X12Error(issues);
    issues.push(issue());
    expect(error.issues).toHaveLength(1);
  });
});
