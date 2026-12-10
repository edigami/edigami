// Calendar dates without JavaScript `Date` (RFC 00002, decision 12). A
// `PlainDate` is a day on the proleptic Gregorian calendar with no time or time
// zone, so results never depend on where or when the faker runs.

export interface PlainDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

const MIN_YEAR = 1;
const MAX_YEAR = 9999;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

/** Builds a date, throwing if it isn't a real day between 0001-01-01 and 9999-12-31. */
export function plainDate(year: number, month: number, day: number): PlainDate {
  if (!Number.isInteger(year) || year < MIN_YEAR || year > MAX_YEAR) {
    throw new RangeError(`Year must be an integer from 1 to 9999: ${year}`);
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`Month must be an integer from 1 to 12: ${month}`);
  }
  const lastDay = daysInMonth(year, month);
  if (!Number.isInteger(day) || day < 1 || day > lastDay) {
    throw new RangeError(
      `Day must be an integer from 1 to ${lastDay} in ${year}-${pad(month, 2)}: ${day}`,
    );
  }
  return { year, month, day };
}

/** Parses an X12 `CCYYMMDD` date, such as DTP03 with format qualifier `D8`. */
export function parseCcyymmdd(text: string): PlainDate {
  if (!/^\d{8}$/.test(text)) {
    throw new RangeError(`Expected 8 digits in CCYYMMDD form: '${text}'`);
  }
  return plainDate(
    Number(text.slice(0, 4)),
    Number(text.slice(4, 6)),
    Number(text.slice(6, 8)),
  );
}

export function formatCcyymmdd(date: PlainDate): string {
  return `${pad(date.year, 4)}${pad(date.month, 2)}${pad(date.day, 2)}`;
}

/** Returns -1 if `a` is earlier, 0 if the same day, 1 if later. Works as an `Array.sort` comparator. */
export function compare(a: PlainDate, b: PlainDate): -1 | 0 | 1 {
  const diff = toDayNumber(a) - toDayNumber(b);
  return diff < 0 ? -1 : diff > 0 ? 1 : 0;
}

export function addDays(date: PlainDate, days: number): PlainDate {
  if (!Number.isInteger(days)) {
    throw new RangeError(`Days must be an integer: ${days}`);
  }
  return fromDayNumber(toDayNumber(date) + days);
}

/** Whole days from `a` to `b`: negative if `b` is earlier. */
export function daysBetween(a: PlainDate, b: PlainDate): number {
  return toDayNumber(b) - toDayNumber(a);
}

/**
 * Moves by whole months. A day past the end of the target month is clamped to
 * its last day: 2024-01-31 plus one month is 2024-02-29.
 */
export function addMonths(date: PlainDate, months: number): PlainDate {
  if (!Number.isInteger(months)) {
    throw new RangeError(`Months must be an integer: ${months}`);
  }
  const monthIndex = date.year * 12 + (date.month - 1) + months;
  const year = Math.floor(monthIndex / 12);
  const month = monthIndex - year * 12 + 1;
  return plainDate(year, month, Math.min(date.day, daysInMonth(year, month)));
}

export function firstOfNextMonth(date: PlainDate): PlainDate {
  return addMonths(plainDate(date.year, date.month, 1), 1);
}

export function endOfMonth(date: PlainDate): PlainDate {
  return plainDate(date.year, date.month, daysInMonth(date.year, date.month));
}

function pad(value: number, width: number): string {
  return String(value).padStart(width, '0');
}

// Days since 1970-01-01, after Howard Hinnant's `days_from_civil`
// (https://howardhinnant.github.io/date_algorithms.html). Years start in March
// so the leap day falls at the end.
function toDayNumber({ year, month, day }: PlainDate): number {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yearOfEra = y - era * 400;
  const dayOfYear = Math.floor((153 * ((month + 9) % 12) + 2) / 5) + day - 1;
  const dayOfEra =
    yearOfEra * 365 +
    Math.floor(yearOfEra / 4) -
    Math.floor(yearOfEra / 100) +
    dayOfYear;
  return era * 146097 + dayOfEra - 719468;
}

// The inverse, after Hinnant's `civil_from_days`.
function fromDayNumber(dayNumber: number): PlainDate {
  const z = dayNumber + 719468;
  const era = Math.floor(z / 146097);
  const dayOfEra = z - era * 146097;
  const yearOfEra = Math.floor(
    (dayOfEra -
      Math.floor(dayOfEra / 1460) +
      Math.floor(dayOfEra / 36524) -
      Math.floor(dayOfEra / 146096)) /
      365,
  );
  const dayOfYear =
    dayOfEra -
    (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const shiftedMonth = Math.floor((5 * dayOfYear + 2) / 153);
  const day = dayOfYear - Math.floor((153 * shiftedMonth + 2) / 5) + 1;
  const month = shiftedMonth < 10 ? shiftedMonth + 3 : shiftedMonth - 9;
  const year = yearOfEra + era * 400 + (month <= 2 ? 1 : 0);
  return plainDate(year, month, day);
}
