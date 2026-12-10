import { describe, expect, it } from 'vitest';
import { fnv1a32, mulberry32, rng } from './rng.ts';

// The golden values below pin the generator. If one of these tests fails, every
// committed fixture would change too: revert the change to rng.ts, or update
// these values together with a full fixture regeneration.

describe('fnv1a32', () => {
  it('matches the published FNV-1a 32-bit test vectors', () => {
    expect(fnv1a32('')).toBe(0x811c9dc5);
    expect(fnv1a32('a')).toBe(0xe40c292c);
    expect(fnv1a32('foobar')).toBe(0xbf9cf968);
  });

  it('hashes UTF-8 bytes, not UTF-16 code units', () => {
    // 'é' is the bytes C3 A9 in UTF-8, but the single code unit E9 in UTF-16.
    let expected = 0x811c9dc5;
    for (const byte of [0xc3, 0xa9]) {
      expected = Math.imul(expected ^ byte, 0x01000193);
    }
    expect(fnv1a32('é')).toBe(expected >>> 0);
  });
});

describe('mulberry32', () => {
  it('pins its first outputs (golden values)', () => {
    const zero = mulberry32(0);
    expect([zero(), zero(), zero(), zero(), zero()]).toEqual([
      1144304738, 1416247, 958946056, 627933444, 2007157716,
    ]);
    const fortyTwo = mulberry32(42);
    expect([fortyTwo(), fortyTwo(), fortyTwo()]).toEqual([
      2581720956, 1925393290, 3661312704,
    ]);
  });

  it('matches the widely copied reference implementation', () => {
    // bryc's version (https://github.com/bryc/code/blob/master/jshash/PRNGs.md),
    // kept here only as an oracle.
    function reference(seed: number): () => number {
      let a = seed;
      return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return (t ^ (t >>> 14)) >>> 0;
      };
    }
    for (const seed of [0, 1, 42, 0x7fffffff, 0x80000000, 0xffffffff]) {
      const ours = mulberry32(seed);
      const theirs = reference(seed);
      for (let i = 0; i < 1000; i += 1) {
        expect(ours()).toBe(theirs());
      }
    }
  });

  it('rejects seeds that are not unsigned 32-bit integers', () => {
    for (const seed of [-1, 2 ** 32, 1.5, Number.NaN]) {
      expect(() => mulberry32(seed)).toThrow(RangeError);
    }
  });
});

describe('rng', () => {
  const path = 'member[0].dmg.birthDate';

  it('pins its first outputs (golden values)', () => {
    const stream = rng(42, path);
    expect([
      stream.nextUint32(),
      stream.nextUint32(),
      stream.nextUint32(),
    ]).toEqual([142176073, 3299162203, 3726633408]);
    const mixed = rng(42, path);
    expect([
      mixed.next(),
      mixed.int(1, 6),
      mixed.pick(['a', 'b', 'c']),
    ]).toEqual([0.033102946588769555, 5, 'c']);
  });

  it('gives the same stream for the same seed and path', () => {
    const a = rng(7, path);
    const b = rng(7, path);
    for (let i = 0; i < 100; i += 1) {
      expect(a.nextUint32()).toBe(b.nextUint32());
    }
  });

  it('gives different streams for a different seed or path', () => {
    const first = rng(42, path).nextUint32();
    expect(rng(43, path).nextUint32()).not.toBe(first);
    expect(rng(42, 'member[1].dmg.birthDate').nextUint32()).not.toBe(first);
  });

  it('keeps streams independent, so drawing from one never shifts another', () => {
    const alone = rng(42, path).nextUint32();
    const other = rng(42, 'member[0].nm1.lastName');
    other.nextUint32();
    other.nextUint32();
    expect(rng(42, path).nextUint32()).toBe(alone);
  });

  it('keeps next() in [0, 1) and int() within its inclusive bounds', () => {
    const stream = rng(1, 'bounds');
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i += 1) {
      const x = stream.next();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      const n = stream.int(-2, 2);
      expect(n).toBeGreaterThanOrEqual(-2);
      expect(n).toBeLessThanOrEqual(2);
      seen.add(n);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([-2, -1, 0, 1, 2]);
    expect(stream.int(5, 5)).toBe(5);
  });

  it('picks every item of a list eventually', () => {
    const stream = rng(1, 'pick');
    const items = ['a', 'b', 'c', 'd'];
    const seen = new Set(Array.from({ length: 200 }, () => stream.pick(items)));
    expect([...seen].sort()).toEqual(items);
  });

  it('rejects bad arguments', () => {
    expect(() => rng(-1, path)).toThrow(RangeError);
    const stream = rng(1, path);
    expect(() => stream.int(3, 2)).toThrow(RangeError);
    expect(() => stream.int(0, 1.5)).toThrow(RangeError);
    expect(() => stream.int(0, 2 ** 32)).toThrow(RangeError);
    expect(() => stream.pick([])).toThrow(RangeError);
  });
});
