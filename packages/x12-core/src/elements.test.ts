import { describe, expect, it } from 'vitest';
import { checkElements, toIsoDate } from './elements.ts';
import type { PositionedSegment } from './reader.ts';
import { parseSegment } from './segments.ts';
import type { SegmentUse } from './spec.ts';

/** One segment, as if the reader found it at offset 100. */
const segmentOf = (text: string): PositionedSegment => ({
  ...parseSegment(text),
  offset: 100,
  segmentNumber: 7,
});

const cov: SegmentUse = {
  segment: 'COV',
  elements: [
    {
      position: 3,
      type: 'ID',
      codes: ['AA', 'BB'],
      description: 'line code',
    },
    { position: 4, type: 'DT', description: 'start date' },
  ],
};

const dte: SegmentUse = {
  segment: 'DTE',
  elements: [
    {
      position: 3,
      type: 'AN',
      formatQualifier: 2,
      description: 'period',
    },
  ],
};

const check = (use: SegmentUse, text: string) =>
  checkElements(segmentOf(text), use);

describe('checkElements', () => {
  it('finds nothing wrong in good values', () => {
    expect(check(cov, 'COV*1**BB*20280229')).toEqual([]);
    expect(check(dte, 'DTE*1*D8*20270101')).toEqual([]);
    expect(check(dte, 'DTE*1*RD8*20270101-20271231')).toEqual([]);
  });

  it('reports a code not in its list, with the codes allowed', () => {
    const text = 'COV*1**XYZ*20270101';
    const [issue, ...rest] = check(cov, text);
    expect(rest).toEqual([]);
    expect(issue).toMatchObject({
      kind: 'invalid-code',
      severity: 'error',
      segment: 'COV',
      element: 'COV03',
      allowed: ['AA', 'BB'],
      actual: 'XYZ',
      segmentNumber: 7,
    });
    expect(issue?.message).toContain('line code');
    // The offset is where the element starts in the text.
    expect(issue?.offset).toBe(100 + text.indexOf('XYZ'));
  });

  it('reports a date that is not a real calendar date', () => {
    for (const date of ['20261332', '20260229', '2026011', '2026-01-01']) {
      expect(check(cov, `COV*1**AA*${date}`)).toMatchObject([
        { kind: 'invalid-date', element: 'COV04', actual: date },
      ]);
    }
  });

  it('checks a date by the format its qualifier names', () => {
    for (const text of [
      'DTE*1*D8*20270230',
      'DTE*1*D8*20270101-20271231',
      'DTE*1*RD8*20270101',
      'DTE*1*RD8*20270101-20271332',
    ]) {
      expect(check(dte, text)).toMatchObject([
        { kind: 'invalid-date', element: 'DTE03' },
      ]);
    }
  });

  it('leaves alone an empty element, one the spec does not list, and an unknown format', () => {
    expect(check(cov, 'COV*ZZ****extra')).toEqual([]);
    expect(check(dte, 'DTE*1*TM*9999')).toEqual([]);
    expect(check({ segment: 'COV' }, 'COV*1**XYZ*99999999')).toEqual([]);
  });

  it('names the loop and the number in the transaction set when given', () => {
    const [issue] = checkElements(segmentOf('COV*1**XYZ'), cov, {
      loop: 'D',
      transactionSetSegmentNumber: 3,
    });
    expect(issue).toMatchObject({ loop: 'D', transactionSetSegmentNumber: 3 });
  });
});

describe('toIsoDate', () => {
  it('turns a real CCYYMMDD date into an ISO string', () => {
    expect(toIsoDate('20270101')).toBe('2027-01-01');
    expect(toIsoDate('20280229')).toBe('2028-02-29');
    expect(toIsoDate('20000229')).toBe('2000-02-29');
  });

  it('gives undefined for anything else', () => {
    for (const text of ['20261332', '20260229', '19000229', '20270100', '']) {
      expect(toIsoDate(text)).toBeUndefined();
    }
  });
});
