import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { isBenefitEnrollment } from './transaction-set.ts';

/** Every `.x12` file in a fixtures folder, as `[name, text]`. */
function fixturesIn(folder: string): [string, string][] {
  const path = fileURLToPath(
    new URL(`../../../fixtures/x12/${folder}`, import.meta.url),
  );
  return readdirSync(path)
    .filter((name) => name.endsWith('.x12'))
    .map((name) => [name, readFileSync(`${path}${name}`, 'utf8')]);
}

const valid834 = fixturesIn('834/005010X220A1/valid/');
const validEnvelopes = fixturesIn('envelope/valid/');
const [[, addSubscriberAlone = ''] = []] = valid834.filter(
  ([name]) => name === 'add-subscriber-alone.x12',
);

describe('isBenefitEnrollment', () => {
  it('recognizes an 834 transaction set header', () => {
    expect(isBenefitEnrollment('ST*834*0001*005010X220A1~BGN*00*12345~')).toBe(
      true,
    );
  });

  it('rejects other transaction sets', () => {
    expect(isBenefitEnrollment('ST*837*0001~')).toBe(false);
  });

  it.each([...valid834, ...validEnvelopes])(
    'recognizes the interchange %s, with the delimiters its ISA declares',
    (_, text) => {
      expect(isBenefitEnrollment(text)).toBe(true);
    },
  );

  it('rejects an interchange whose transaction set is another one', () => {
    const claim = addSubscriberAlone.replace('ST*834*', 'ST*837*');
    expect(claim).not.toBe(addSubscriberAlone);
    expect(isBenefitEnrollment(claim)).toBe(false);
  });

  it('rejects an interchange whose ISA it cannot read', () => {
    expect(isBenefitEnrollment(`\uFEFF${addSubscriberAlone}`)).toBe(false);
    expect(
      isBenefitEnrollment(addSubscriberAlone.replace('*00501*', '*00401*')),
    ).toBe(false);
  });

  it('rejects text with no transaction set', () => {
    expect(isBenefitEnrollment('')).toBe(false);
    expect(isBenefitEnrollment(addSubscriberAlone.slice(0, 50))).toBe(false);
    expect(isBenefitEnrollment(addSubscriberAlone.slice(0, 108))).toBe(false);
  });
});
