import { describe, expect, it } from 'vitest';
import {
  address,
  email,
  firstNames,
  foldToAscii,
  isPrintableAscii,
  isSyntheticSsn,
  lastName,
  lastNames,
  nameMaxLengths,
  personName,
  phone,
  ssn,
  suffixes,
} from './identity.ts';
import { rng } from './rng.ts';
import { waPlaces } from './wa-places.ts';

const SEEDS = Array.from({ length: 2000 }, (_, i) => i);

function nameFor(seed: number) {
  return personName({
    first: rng(seed, 'name.first'),
    middle: rng(seed, 'name.middle'),
    last: rng(seed, 'name.last'),
    suffix: rng(seed, 'name.suffix'),
    length: rng(seed, 'name.length'),
  });
}

describe('ssn', () => {
  it('stays in area 900-999, group 01-49, serial 0001-9999', () => {
    for (const seed of SEEDS) {
      const value = ssn(rng(seed, 'ssn'));
      expect(value).toMatch(/^\d{9}$/);
      const area = Number(value.slice(0, 3));
      const group = Number(value.slice(3, 5));
      const serial = Number(value.slice(5));
      expect(area).toBeGreaterThanOrEqual(900);
      expect(group).toBeGreaterThanOrEqual(1);
      expect(group).toBeLessThanOrEqual(49);
      expect(serial).toBeGreaterThanOrEqual(1);
      expect(isSyntheticSsn(value)).toBe(true);
    }
  });

  it('reaches both ends of each part', () => {
    const values = SEEDS.map((seed) => ssn(rng(seed, 'ssn')));
    const areas = values.map((v) => Number(v.slice(0, 3)));
    const groups = values.map((v) => Number(v.slice(3, 5)));
    expect(Math.min(...areas)).toBe(900);
    expect(Math.max(...areas)).toBe(999);
    expect(Math.min(...groups)).toBe(1);
    expect(Math.max(...groups)).toBe(49);
  });
});

describe('isSyntheticSsn', () => {
  it.each(['900010001', '999499999', '950250001'])('accepts %s', (value) => {
    expect(isSyntheticSsn(value)).toBe(true);
  });

  it.each([
    ['an SSA area', '123450001'],
    ['area 666', '666010001'],
    ['group 00', '900000001'],
    ['serial 0000', '900010000'],
    ['an ITIN group (50)', '900500001'],
    ['an ITIN group (70)', '900700001'],
    ['an ATIN group (93)', '900930001'],
    ['the advertising range, whose group 65 is an ITIN group', '987654320'],
    ['dashes', '900-01-0001'],
    ['8 digits', '90001000'],
  ])('refuses %s', (_, value) => {
    expect(isSyntheticSsn(value)).toBe(false);
  });
});

describe('personName', () => {
  it('puts TEST in every first and last name', () => {
    for (const seed of SEEDS) {
      const name = nameFor(seed);
      expect(name.first).toContain('TEST');
      expect(name.last).toContain('TEST');
    }
  });

  it('makes about one name in twenty as long as NM103 and NM104 allow', () => {
    const names = SEEDS.map(nameFor);
    const long = names.filter((n) => n.last.length === nameMaxLengths.last);
    expect(long.length).toBeGreaterThan(SEEDS.length * 0.03);
    expect(long.length).toBeLessThan(SEEDS.length * 0.07);
    for (const n of long) {
      expect(n.first).toHaveLength(nameMaxLengths.first);
      expect(n.first.startsWith('TEST')).toBe(true);
      expect(n.last).toMatch(/^(O'TEST|TEST)/);
      expect(n.last).toMatch(/^[A-Z'-]+$/);
      expect(n.first).toMatch(/^[A-Z]+$/);
    }
    for (const n of names) {
      expect(n.last.length).toBeLessThanOrEqual(nameMaxLengths.last);
      expect(n.first.length).toBeLessThanOrEqual(nameMaxLengths.first);
      expect(n.middle?.length ?? 0).toBeLessThanOrEqual(nameMaxLengths.middle);
      expect(n.suffix?.length ?? 0).toBeLessThanOrEqual(nameMaxLengths.suffix);
    }
  });

  it('reaches apostrophes, hyphens, middle initials and no middle name', () => {
    const names = SEEDS.map(nameFor);
    expect(names.some((n) => n.last.startsWith("O'TEST"))).toBe(true);
    expect(names.some((n) => /^TEST[A-Z]+-[A-Z]+$/.test(n.last))).toBe(true);
    expect(names.some((n) => n.middle === undefined)).toBe(true);
    expect(names.some((n) => n.middle?.length === 1)).toBe(true);
    expect(names.every((n) => !('middle' in n) || n.middle !== undefined)).toBe(
      true,
    );
  });

  it('gives about one name in ten a suffix, each from the list', () => {
    const names = SEEDS.map(nameFor);
    const withSuffix = names.filter((n) => n.suffix !== undefined);
    expect(withSuffix.length).toBeGreaterThan(SEEDS.length * 0.07);
    expect(withSuffix.length).toBeLessThan(SEEDS.length * 0.13);
    for (const s of suffixes) {
      expect(withSuffix.some((n) => n.suffix === s)).toBe(true);
    }
    expect(withSuffix.every((n) => suffixes.includes(n.suffix ?? ''))).toBe(
      true,
    );
    expect(names.every((n) => !('suffix' in n) || n.suffix !== undefined)).toBe(
      true,
    );
  });

  it('draws first and last names from the TEST lists', () => {
    expect(firstNames.every((n) => n.startsWith('TEST'))).toBe(true);
    expect(lastNames.every((n) => n.startsWith('TEST'))).toBe(true);
  });

  it('takes its last name from lastName() on the same stream', () => {
    for (const seed of SEEDS.slice(0, 200)) {
      expect(
        nameFor(seed).last.startsWith(lastName(rng(seed, 'name.last'))),
      ).toBe(true);
    }
  });

  it('keeps each part on its own stream', () => {
    const a = nameFor(7);
    const b = personName({
      first: rng(8, 'name.first'),
      middle: rng(7, 'name.middle'),
      last: rng(7, 'name.last'),
      suffix: rng(7, 'name.suffix'),
      length: rng(7, 'name.length'),
    });
    expect(b.last).toBe(a.last);
    expect(b.middle).toBe(a.middle);
    expect(b.suffix).toBe(a.suffix);
  });
});

describe('foldToAscii', () => {
  it.each([
    ['TESTJOSÉ', 'TESTJOSE'],
    ['TESTPEÑA', 'TESTPENA'],
    ['TESTMÜLLER', 'TESTMULLER'],
    ['testçå', 'testca'],
    ['ﬁ', 'fi'],
    ['ＴＥＳＴ', 'TEST'],
    ["O'TESTCEDAR-BIRCH", "O'TESTCEDAR-BIRCH"],
  ])('folds %s to %s', (value, folded) => {
    expect(foldToAscii(value)).toBe(folded);
    expect(isPrintableAscii(foldToAscii(value))).toBe(true);
  });

  it.each(['TESTSTRAßE', 'TEST😀', 'TESTŁ'])(
    'leaves %s with a character that has no ASCII form',
    (value) => {
      expect(isPrintableAscii(foldToAscii(value))).toBe(false);
    },
  );
});

describe('isPrintableAscii', () => {
  it('accepts space to tilde, and nothing else', () => {
    expect(isPrintableAscii(' ~TEST 123')).toBe(true);
    expect(isPrintableAscii('')).toBe(true);
    for (const c of ['\t', '\n', '\x7F', '\u00A0', 'É']) {
      expect(isPrintableAscii(c)).toBe(false);
    }
  });
});

describe('phone and email', () => {
  it('uses 555-0100 to 555-0199', () => {
    for (const seed of SEEDS.slice(0, 500)) {
      expect(phone(rng(seed, 'phone'))).toMatch(/^\d{3}55501\d\d$/);
    }
  });

  it('uses example.com', () => {
    expect(email({ first: 'TESTALPHA', last: "O'TESTCEDAR-BIRCH" })).toBe(
      'testalpha.otestcedarbirch@example.com',
    );
  });
});

describe('address', () => {
  it('has a TEST street and a real WA city and ZIP code', () => {
    for (const seed of SEEDS.slice(0, 500)) {
      const a = address({
        street: rng(seed, 'address.street'),
        place: rng(seed, 'address.place'),
      });
      expect(a.lines[0]).toMatch(/^\d{3,4} TEST[A-Z]+ [A-Z]+$/);
      expect(a.state).toBe('WA');
      expect(waPlaces).toContainEqual(
        expect.objectContaining({
          city: a.city,
          zip: a.zip,
        }),
      );
    }
  });

  it('sometimes has a second line', () => {
    const lines = SEEDS.slice(0, 200).map(
      (seed) =>
        address({
          street: rng(seed, 'address.street'),
          place: rng(seed, 'address.place'),
        }).lines.length,
    );
    expect(lines).toContain(1);
    expect(lines).toContain(2);
  });
});

describe('waPlaces', () => {
  it('has WA ZIP codes and FIPS county codes, each city once', () => {
    for (const p of waPlaces) {
      expect(p.zip, p.city).toMatch(/^9(8\d|9[0-4])\d\d$/);
      // Washington's counties are 53001-53077, odd numbers only.
      expect(p.countyFips, p.city).toMatch(/^530[0-7][13579]$/);
      expect(Number(p.countyFips.slice(2)), p.city).toBeLessThanOrEqual(77);
      expect(p.city, p.city).toMatch(/^[A-Z ]+$/);
    }
    const cities = waPlaces.map((p) => p.city);
    expect(new Set(cities).size).toBe(cities.length);
  });
});
