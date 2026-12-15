import type { ElementSpec, LoopSpec, SegmentUse } from '@edigami/x12-core';
import { describe, expect, it } from 'vitest';
import {
  actionCodes,
  genderCodes,
  insuranceLineCodes,
  maintenanceTypeCodes,
} from './codes.ts';
import { benefitEnrollmentSpec } from './spec.ts';

/** Every use of segment `id` in the spec, at any depth. */
function usesOf(content: readonly (SegmentUse | LoopSpec)[], id: string) {
  return content.flatMap((entry): SegmentUse[] =>
    'segment' in entry
      ? entry.segment === id
        ? [entry]
        : []
      : usesOf(entry.content, id),
  );
}

/** The element at `position` in every use of segment `id`. */
const elementsOf = (id: string, position: number): ElementSpec[] =>
  usesOf(benefitEnrollmentSpec.content, id).flatMap((use) =>
    (use.elements ?? []).filter((e) => e.position === position),
  );

// RFC 00003, decision 6: the code lists v1 checks, and decision 2: their
// names, exported apart from the model, which keeps codes as sent.
describe.each([
  ['BGN08', 'BGN', 8, actionCodes, ['2', '4', 'RX']],
  [
    'INS03',
    'INS',
    3,
    maintenanceTypeCodes,
    ['001', '021', '024', '025', '030'],
  ],
  ['DMG03', 'DMG', 3, genderCodes, ['F', 'M', 'U']],
  ['HD03', 'HD', 3, insuranceLineCodes, ['DEN', 'HLT', 'VIS']],
] as const)('%s', (_name, id, position, table, someCodes) => {
  it('names every code the spec checks, and only those', () => {
    const elements = elementsOf(id, position);
    expect(elements.length).toBeGreaterThan(0);
    for (const element of elements) {
      expect(element.type).toBe('ID');
      expect(element.codes).toEqual(Object.keys(table));
    }
  });

  it('holds the codes the fixtures send, each with a name', () => {
    for (const code of someCodes) {
      expect(Object.keys(table)).toContain(code);
    }
    for (const name of Object.values(table)) expect(name).not.toBe('');
  });
});
