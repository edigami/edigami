// Synthetic identity (RFC 00002, decision 14): values that look real enough
// for a parser but can't belong to a real person.
//
// - SSNs: area 900–999, group 01–49. SSA has never issued an area starting
//   with 9, and the IRS uses 9xx only for ITINs (groups 50–65, 70–88, 90–92,
//   94–99) and ATINs (group 93), so groups 01–49 are none of them. Verified
//   against IRS Publication 4757 and the Internal Revenue Manual on
//   2026-12-10 (plan gap G2).
// - Every first and last name contains `TEST`.
// - Phone numbers use 555-0100 to 555-0199, which NANPA keeps fictional in
//   every area code; emails use `example.com` (RFC 2606).
// - Street addresses are fake (`TEST` in the street name); cities, ZIP codes
//   and counties are real (wa-places.ts).
//
// Frozen like rng.ts: the lists are picked by index, so changing them changes
// generated fixtures. Append only, together with a fixture regeneration.
import type { Address, PersonName } from './model.ts';
import type { Rng } from './rng.ts';
import { waPlaces } from './wa-places.ts';

/** First names: `TEST` plus the NATO alphabet. */
export const firstNames: readonly string[] = [
  'ALPHA',
  'BRAVO',
  'CHARLIE',
  'DELTA',
  'ECHO',
  'FOXTROT',
  'GOLF',
  'HOTEL',
  'INDIA',
  'JULIETT',
  'KILO',
  'LIMA',
  'MIKE',
  'NOVEMBER',
  'OSCAR',
  'PAPA',
  'QUEBEC',
  'ROMEO',
  'SIERRA',
  'TANGO',
  'UNIFORM',
  'VICTOR',
  'WHISKEY',
  'XRAY',
  'YANKEE',
  'ZULU',
].map((n) => `TEST${n}`);

/** Last names: `TEST` plus a tree. */
export const lastNames: readonly string[] = [
  'ALDER',
  'ASPEN',
  'BIRCH',
  'CEDAR',
  'CYPRESS',
  'ELM',
  'FIR',
  'HAZEL',
  'HEMLOCK',
  'JUNIPER',
  'LARCH',
  'LAUREL',
  'MAPLE',
  'OAK',
  'PINE',
  'POPLAR',
  'SPRUCE',
  'WILLOW',
].map((n) => `TEST${n}`);

/** The generational suffixes a generated name can have (NM107). */
export const suffixes: readonly string[] = ['JR', 'SR', 'II', 'III'];

/**
 * The longest each part of a name can be: the 5010 maximum lengths of NM103
 * (data element 1035), NM104 (1036), NM105 (1037) and NM107 (1039).
 */
export const nameMaxLengths: Readonly<Record<keyof PersonName, number>> = {
  last: 60,
  first: 35,
  middle: 25,
  suffix: 10,
};

/**
 * A `TEST`-marked name. One last name in six has an apostrophe
 * (`O'TESTCEDAR`) and one in six a hyphen (`TESTCEDAR-BIRCH`); half the names
 * have a single-letter middle name, and one in ten a suffix from `suffixes`.
 * One name in twenty is as long as NM103 and NM104 allow (`nameMaxLengths`):
 * its last and first names go on with more trees and NATO words, run
 * together, and stop at the maximum. Each part has its own stream.
 */
export function personName(r: {
  first: Rng;
  middle: Rng;
  last: Rng;
  suffix: Rng;
  length: Rng;
}): PersonName {
  const long = r.length.int(0, 19) === 0;
  const first = long
    ? lengthen(
        r.first.pick(firstNames),
        firstNames,
        nameMaxLengths.first,
        r.length,
      )
    : r.first.pick(firstNames);
  const last = long
    ? lengthen(lastName(r.last), lastNames, nameMaxLengths.last, r.length)
    : lastName(r.last);
  const middle =
    r.middle.int(0, 1) === 0 ? undefined : r.middle.pick(LETTERS.split(''));
  const suffix = r.suffix.int(0, 9) === 0 ? r.suffix.pick(suffixes) : undefined;
  return {
    last,
    first,
    ...(middle === undefined ? {} : { middle }),
    ...(suffix === undefined ? {} : { suffix }),
  };
}

/**
 * `value` with accented letters and other compatibility forms folded to plain
 * ones (`TESTJOSÉ` → `TESTJOSE`, `ﬁ` → `fi`): NFKD, then combining marks
 * dropped. A character with no plain form, such as `ß`, is left as it is.
 */
export function foldToAscii(value: string): string {
  return value.normalize('NFKD').replace(/\p{M}/gu, '');
}

/** Whether every character of `value` is printable ASCII (space to `~`). */
export function isPrintableAscii(value: string): boolean {
  return /^[\x20-\x7E]*$/.test(value);
}

/**
 * A `TEST`-marked last name: one in six has an apostrophe (`O'TESTCEDAR`),
 * one in six a hyphen (`TESTCEDAR-BIRCH`).
 */
export function lastName(r: Rng): string {
  const base = r.pick(lastNames);
  const shape = r.int(1, 6);
  return shape === 1
    ? `O'${base}`
    : shape === 2
      ? `${base}-${r.pick(lastNames).slice('TEST'.length)}`
      : base;
}

/**
 * `name` with words from `words` (less their `TEST`) run on after it, cut to
 * exactly `max` characters. `name` keeps its `TEST` marker at the start.
 */
function lengthen(
  name: string,
  words: readonly string[],
  max: number,
  r: Rng,
): string {
  let long = name;
  while (long.length < max) long += r.pick(words).slice('TEST'.length);
  return long.slice(0, max);
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** An SSN from area 900–999, group 01–49 and serial 0001–9999, as 9 digits. */
export function ssn(r: Rng): string {
  const area = r.int(900, 999);
  const group = r.int(1, 49);
  const serial = r.int(1, 9999);
  return `${area}${pad(group, 2)}${pad(serial, 4)}`;
}

/** Whether `value` is 9 digits in the synthetic SSN range that `ssn()` uses. */
export function isSyntheticSsn(value: string): boolean {
  return /^9\d\d(0[1-9]|[1-4]\d)(?!0000)\d{4}$/.test(value);
}

const WA_AREA_CODES = ['206', '253', '360', '425', '509', '564'] as const;

/** A 10-digit phone number: a WA area code, then 555-0100 to 555-0199. */
export function phone(r: Rng): string {
  return `${r.pick(WA_AREA_CODES)}5550${r.int(100, 199)}`;
}

/** `first.last@example.com`, lowercase, letters and digits only. */
export function email(name: PersonName): string {
  const clean = (part: string) => part.toLowerCase().replace(/[^a-z0-9]/g, '');
  return `${clean(name.first)}.${clean(name.last)}@example.com`;
}

const STREET_SUFFIXES = ['ST', 'AVE', 'RD', 'WAY', 'LN', 'DR', 'CT', 'PL'];

/**
 * A WA address: a fake street (`1234 TESTALDER AVE`), one address in five with
 * a second line (`APT 12`), and a real city and ZIP code from wa-places.ts.
 */
export function address(r: { street: Rng; place: Rng }): Address {
  const number = r.street.int(100, 9999);
  const street = `${number} ${r.street.pick(lastNames)} ${r.street.pick(STREET_SUFFIXES)}`;
  const place = r.place.pick(waPlaces);
  const where = { city: place.city, state: 'WA', zip: place.zip };
  return r.street.int(1, 5) === 1
    ? { lines: [street, `APT ${r.street.int(1, 399)}`], ...where }
    : { lines: [street], ...where };
}

function pad(value: number, width: number): string {
  return String(value).padStart(width, '0');
}
