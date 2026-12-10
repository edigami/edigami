// The faker's only source of randomness (RFC 00002, decision 5). It is frozen:
// changing any line here changes every generated fixture, and the golden-value
// tests in rng.test.ts fail on purpose. Change it only together with a full
// fixture regeneration.

const UINT32_RANGE = 2 ** 32;

/** A seeded random stream. Every value comes from `nextUint32`. */
export interface Rng {
  /** The next unsigned 32-bit integer. */
  nextUint32(): number;
  /** A float in [0, 1). */
  next(): number;
  /** An integer from `min` to `max`, both inclusive. */
  int(min: number, max: number): number;
  /** One item of a non-empty list. */
  pick<T>(items: readonly T[]): T;
}

/**
 * 32-bit FNV-1a over the UTF-8 bytes of `text`
 * (http://www.isthe.com/chongo/tech/comp/fnv/). Returns an unsigned integer.
 */
export function fnv1a32(text: string): number {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Tommy Ettinger's mulberry32: returns a function that yields the next unsigned
 * 32-bit integer of the stream seeded with `seed`.
 */
export function mulberry32(seed: number): () => number {
  assertUint32(seed, 'Seed');
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
}

/**
 * The stream for one field path under one scenario seed, for example
 * `rng(42, 'member[0].dmg.birthDate')`. Each path has its own stream, so adding
 * or reordering fields leaves the values of other fields unchanged.
 */
export function rng(seed: number, path: string): Rng {
  assertUint32(seed, 'Seed');
  const nextUint32 = mulberry32(fnv1a32(`${seed}/${path}`));
  const next = (): number => nextUint32() / UINT32_RANGE;
  return {
    nextUint32,
    next,
    int(min, max) {
      if (
        !Number.isSafeInteger(min) ||
        !Number.isSafeInteger(max) ||
        min > max
      ) {
        throw new RangeError(
          `Expected integers with min <= max: ${min}, ${max}`,
        );
      }
      if (max - min + 1 > UINT32_RANGE) {
        throw new RangeError(`Range is wider than 2^32: ${min}, ${max}`);
      }
      return min + Math.floor(next() * (max - min + 1));
    },
    pick(items) {
      if (items.length === 0) {
        throw new RangeError('Cannot pick from an empty list');
      }
      return items[Math.floor(next() * items.length)] as (typeof items)[number];
    },
  };
}

function assertUint32(value: number, name: string): void {
  if (!Number.isInteger(value) || value < 0 || value >= UINT32_RANGE) {
    throw new RangeError(
      `${name} must be an integer from 0 to 2^32 - 1: ${value}`,
    );
  }
}
