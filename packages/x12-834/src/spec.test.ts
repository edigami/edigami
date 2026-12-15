import type { LoopSpec, SegmentUse } from '@edigami/x12-core';
import { describe, expect, it } from 'vitest';
import { benefitEnrollmentSpec } from './spec.ts';

type Entry = SegmentUse | LoopSpec;

/** Every entry of the spec, loops and the segments in them, with a name. */
function entries(
  content: readonly Entry[],
  where = 'top level',
): { name: string; entry: Entry }[] {
  return content.flatMap((entry) =>
    'segment' in entry
      ? [
          {
            name: `${entry.segment}${entry.qualifier ? `*${entry.qualifier.values.join('|')}` : ''} in ${where}`,
            entry,
          },
        ]
      : [
          { name: `loop ${entry.loop}`, entry },
          ...entries(entry.content, `loop ${entry.loop}`),
        ],
  );
}

describe('the 005010X220A1 spec', () => {
  it('is the 834 guide that ST03 and GS08 name', () => {
    expect(benefitEnrollmentSpec.transactionSet).toBe('834');
    expect(benefitEnrollmentSpec.implementation).toBe('005010X220A1');
  });

  // RFC 00003, decision 4: every entry rests on a companion guide row or,
  // for structure the guide doesn't show, on the pyx12 map.
  it('cites the HCA guide or pyx12 for every entry', () => {
    const all = entries(benefitEnrollmentSpec.content);
    expect(all.length).toBeGreaterThan(10);
    for (const { name, entry } of all) {
      expect(entry.source, name).toMatch(/HCA-4\.12 #\d|pyx12/);
    }
  });

  it('has the loops the fixtures read, each in its place', () => {
    const loops = entries(benefitEnrollmentSpec.content)
      .map(({ name }) => name)
      .filter((name) => name.startsWith('loop '));
    expect(loops).toEqual([
      'loop 1000A',
      'loop 1000B',
      'loop 2000',
      'loop 2100A',
      'loop 2100B',
      'loop 2100C',
      'loop 2200',
      'loop 2300',
      'loop 2700',
      'loop 2750',
    ]);
  });
});
