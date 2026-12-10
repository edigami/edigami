import { describe, expect, it } from 'vitest';
import {
  findSegment,
  insertAfter,
  mutate,
  removeSegment,
  setElement,
} from './mutate.ts';
import type { Segment } from './segment.ts';

const segments: readonly Segment[] = Object.freeze([
  { id: 'ST', elements: ['834', '0001'] },
  { id: 'REF', elements: ['38', 'EDIGAMI-POLICY-1'] },
  { id: 'REF', elements: ['17', 'EDIGAMI-CLIENT-1'] },
  { id: 'NM1', elements: ['IL', '1', ['A', 'B']] },
  { id: 'SE', elements: ['5', '0001'] },
]);

describe('findSegment', () => {
  it('finds the first segment with the ID by default', () => {
    expect(findSegment(segments, { id: 'REF' })).toBe(1);
  });

  it('counts nth from 1, and from the end when negative', () => {
    expect(findSegment(segments, { id: 'REF', nth: 2 })).toBe(2);
    expect(findSegment(segments, { id: 'REF', nth: -1 })).toBe(2);
    expect(findSegment(segments, { id: 'REF', nth: -2 })).toBe(1);
  });

  it('throws when there is no such segment', () => {
    expect(() => findSegment(segments, { id: 'DTP' })).toThrow(RangeError);
    expect(() => findSegment(segments, { id: 'REF', nth: 3 })).toThrow(
      /REF number 3/,
    );
    expect(() => findSegment(segments, { id: 'REF', nth: -3 })).toThrow(
      RangeError,
    );
  });

  it('refuses an nth of 0 or a fraction', () => {
    expect(() => findSegment(segments, { id: 'REF', nth: 0 })).toThrow(
      RangeError,
    );
    expect(() => findSegment(segments, { id: 'REF', nth: 1.5 })).toThrow(
      RangeError,
    );
  });
});

describe('setElement', () => {
  it('sets an element by its 1-based position', () => {
    const out = mutate(segments, setElement({ id: 'SE' }, 1, '6'));
    expect(out[4]).toEqual({ id: 'SE', elements: ['6', '0001'] });
  });

  it('passes the current value to a function', () => {
    const out = mutate(
      segments,
      setElement({ id: 'SE' }, 1, (v) => String(Number(v) + 1)),
    );
    expect(out[4]?.elements[0]).toBe('6');
  });

  it('can set a composite', () => {
    const out = mutate(segments, setElement({ id: 'NM1' }, 3, ['C']));
    expect(out[3]?.elements).toEqual(['IL', '1', ['C']]);
  });

  it('fills the gap with empty elements when setting past the end', () => {
    const out = mutate(segments, setElement({ id: 'ST' }, 4, 'X'));
    expect(out[0]?.elements).toEqual(['834', '0001', '', 'X']);
  });

  it('passes undefined to a function past the end', () => {
    const seen: unknown[] = [];
    mutate(
      segments,
      setElement({ id: 'ST' }, 3, (v) => {
        seen.push(v);
        return 'X';
      }),
    );
    expect(seen).toEqual([undefined]);
  });

  it('refuses a position below 1', () => {
    expect(() => setElement({ id: 'SE' }, 0, '1')).toThrow(RangeError);
  });
});

describe('removeSegment and insertAfter', () => {
  it('removes the segment ref picks', () => {
    const out = mutate(segments, removeSegment({ id: 'REF', nth: 2 }));
    expect(out.map((s) => s.id)).toEqual(['ST', 'REF', 'NM1', 'SE']);
    expect(out[1]?.elements[0]).toBe('38');
  });

  it('inserts right after the segment ref picks', () => {
    const extra: Segment = { id: 'DTP', elements: ['007', 'D8', '20261210'] };
    const out = mutate(segments, insertAfter({ id: 'NM1' }, extra));
    expect(out.map((s) => s.id)).toEqual([
      'ST',
      'REF',
      'REF',
      'NM1',
      'DTP',
      'SE',
    ]);
  });
});

describe('mutate', () => {
  it('applies mutations in order', () => {
    const out = mutate(
      segments,
      removeSegment({ id: 'REF' }),
      setElement({ id: 'REF' }, 1, 'ZZ'),
    );
    expect(out.map((s) => s.elements[0])).toEqual(['834', 'ZZ', 'IL', '5']);
  });

  it('never changes its input', () => {
    const before = JSON.stringify(segments);
    mutate(
      segments,
      setElement({ id: 'SE' }, 1, '9'),
      removeSegment({ id: 'ST' }),
      insertAfter({ id: 'SE' }, { id: 'IEA', elements: ['1'] }),
    );
    expect(JSON.stringify(segments)).toBe(before);
  });

  it('returns a copy when given no mutations', () => {
    const out = mutate(segments);
    expect(out).toEqual(segments);
    expect(out).not.toBe(segments);
  });
});
