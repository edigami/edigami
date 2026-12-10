import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  compare,
  daysBetween,
  daysInMonth,
  endOfMonth,
  firstOfNextMonth,
  formatCcyymmdd,
  isLeapYear,
  type PlainDate,
  parseCcyymmdd,
  plainDate,
} from './dates.ts';

const d = (text: string): PlainDate => parseCcyymmdd(text);
const f = (date: PlainDate): string => formatCcyymmdd(date);

describe('plainDate', () => {
  it('accepts real days, including Feb 29 in a leap year', () => {
    expect(plainDate(2024, 2, 29)).toEqual({ year: 2024, month: 2, day: 29 });
    expect(plainDate(2000, 2, 29)).toEqual({ year: 2000, month: 2, day: 29 });
  });

  it('rejects days that do not exist', () => {
    expect(() => plainDate(2025, 2, 29)).toThrow(RangeError);
    expect(() => plainDate(1900, 2, 29)).toThrow(RangeError);
    expect(() => plainDate(2025, 4, 31)).toThrow(RangeError);
    expect(() => plainDate(2025, 13, 1)).toThrow(RangeError);
    expect(() => plainDate(2025, 0, 1)).toThrow(RangeError);
    expect(() => plainDate(2025, 1, 0)).toThrow(RangeError);
    expect(() => plainDate(2025, 1, 1.5)).toThrow(RangeError);
    expect(() => plainDate(0, 1, 1)).toThrow(RangeError);
    expect(() => plainDate(10000, 1, 1)).toThrow(RangeError);
  });
});

describe('isLeapYear and daysInMonth', () => {
  it('follows the Gregorian century rule', () => {
    expect([1900, 2000, 2023, 2024, 2100].map(isLeapYear)).toEqual([
      false,
      true,
      false,
      true,
      false,
    ]);
  });

  it('knows the length of every month', () => {
    const lengths = Array.from({ length: 12 }, (_, i) =>
      daysInMonth(2025, i + 1),
    );
    expect(lengths).toEqual([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
    expect(daysInMonth(2024, 2)).toBe(29);
  });
});

describe('CCYYMMDD', () => {
  it('round-trips', () => {
    for (const text of ['20240229', '20251231', '00010101', '99991231']) {
      expect(f(d(text))).toBe(text);
    }
  });

  it('pads small values', () => {
    expect(f(plainDate(5, 3, 7))).toBe('00050307');
  });

  it('rejects malformed text and impossible dates', () => {
    for (const text of [
      '2025123',
      '202512311',
      '2025-12-31',
      ' 20251231',
      '20250229',
      '20251301',
    ]) {
      expect(() => parseCcyymmdd(text)).toThrow(RangeError);
    }
  });
});

describe('compare', () => {
  it('orders dates', () => {
    expect(compare(d('20241231'), d('20250101'))).toBe(-1);
    expect(compare(d('20250101'), d('20250101'))).toBe(0);
    expect(compare(d('20250301'), d('20250228'))).toBe(1);
  });

  it('works as a sort comparator', () => {
    const sorted = ['20250101', '20240229', '20241231']
      .map(d)
      .sort(compare)
      .map(f);
    expect(sorted).toEqual(['20240229', '20241231', '20250101']);
  });
});

describe('addDays', () => {
  it('crosses Feb 29 and year-end', () => {
    expect(f(addDays(d('20240228'), 1))).toBe('20240229');
    expect(f(addDays(d('20240229'), 1))).toBe('20240301');
    expect(f(addDays(d('20250228'), 1))).toBe('20250301');
    expect(f(addDays(d('20241231'), 1))).toBe('20250101');
    expect(f(addDays(d('20250101'), -1))).toBe('20241231');
    expect(f(addDays(d('20240101'), 366))).toBe('20250101');
    expect(f(addDays(d('20250315'), 0))).toBe('20250315');
  });

  it('matches Date.UTC for every day from 1899 to 2101', () => {
    const msPerDay = 86_400_000;
    const start = d('18990101');
    const days = (Date.UTC(2101, 11, 31) - Date.UTC(1899, 0, 1)) / msPerDay;
    for (let i = 0; i <= days; i += 1) {
      const expected = new Date(Date.UTC(1899, 0, 1) + i * msPerDay);
      const actual = addDays(start, i);
      expect(actual).toEqual({
        year: expected.getUTCFullYear(),
        month: expected.getUTCMonth() + 1,
        day: expected.getUTCDate(),
      });
    }
  });

  it('rejects fractional days and results outside the supported years', () => {
    expect(() => addDays(d('20250101'), 0.5)).toThrow(RangeError);
    expect(() => addDays(d('99991231'), 1)).toThrow(RangeError);
    expect(() => addDays(d('00010101'), -1)).toThrow(RangeError);
  });
});

describe('daysBetween', () => {
  it('counts across Feb 29 and year-end, and is negative backwards', () => {
    expect(daysBetween(plainDate(2024, 2, 28), plainDate(2024, 3, 1))).toBe(2);
    expect(daysBetween(plainDate(2023, 12, 31), plainDate(2024, 1, 1))).toBe(1);
    expect(daysBetween(plainDate(2024, 1, 1), plainDate(2025, 1, 1))).toBe(366);
    expect(daysBetween(plainDate(2024, 3, 1), plainDate(2024, 2, 28))).toBe(-2);
    expect(daysBetween(plainDate(2024, 3, 1), plainDate(2024, 3, 1))).toBe(0);
  });

  it('undoes addDays', () => {
    const from = plainDate(1999, 7, 15);
    for (const days of [-4000, -1, 0, 1, 365, 9000]) {
      expect(daysBetween(from, addDays(from, days))).toBe(days);
    }
  });
});

describe('addMonths', () => {
  it('keeps the day when the target month has it', () => {
    expect(f(addMonths(d('20250115'), 1))).toBe('20250215');
    expect(f(addMonths(d('20251115'), 2))).toBe('20260115');
    expect(f(addMonths(d('20250115'), -1))).toBe('20241215');
    expect(f(addMonths(d('20250115'), 24))).toBe('20270115');
  });

  it('clamps to the end of a shorter month, including Feb 29', () => {
    expect(f(addMonths(d('20240131'), 1))).toBe('20240229');
    expect(f(addMonths(d('20250131'), 1))).toBe('20250228');
    expect(f(addMonths(d('20240229'), 12))).toBe('20250228');
    expect(f(addMonths(d('20240229'), 48))).toBe('20280229');
    expect(f(addMonths(d('20250331'), -1))).toBe('20250228');
  });

  it('rejects fractional months', () => {
    expect(() => addMonths(d('20250101'), 1.5)).toThrow(RangeError);
  });
});

describe('firstOfNextMonth and endOfMonth', () => {
  it('handle mid-month, month-end and year-end', () => {
    expect(f(firstOfNextMonth(d('20250115')))).toBe('20250201');
    expect(f(firstOfNextMonth(d('20250131')))).toBe('20250201');
    expect(f(firstOfNextMonth(d('20251201')))).toBe('20260101');
    expect(f(firstOfNextMonth(d('20251231')))).toBe('20260101');
  });

  it('find the last day, including Feb 29', () => {
    expect(f(endOfMonth(d('20240201')))).toBe('20240229');
    expect(f(endOfMonth(d('20250210')))).toBe('20250228');
    expect(f(endOfMonth(d('21000215')))).toBe('21000228');
    expect(f(endOfMonth(d('20251231')))).toBe('20251231');
    expect(f(endOfMonth(d('20250401')))).toBe('20250430');
  });
});
