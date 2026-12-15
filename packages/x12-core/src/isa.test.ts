import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { readIsa } from './isa.ts';

const envelopeFolder = fileURLToPath(
  new URL('../../../fixtures/x12/envelope/', import.meta.url),
);

/** ISA01–ISA16 of a well-formed, synthetic ISA, padded as the standard fixes. */
const elements = [
  '00',
  '          ',
  '00',
  '          ',
  'ZZ',
  'EDIGAMI-HCA    ',
  'ZZ',
  'EDIGAMI-UMP    ',
  '261210',
  '0800',
  '^',
  '00501',
  '000000109',
  '0',
  'T',
  ':',
];

/** Builds an ISA from `elements`, with some of them replaced (keyed 1–16). */
const isa = (
  changes: Record<number, string> = {},
  separator = '*',
  terminator = '~',
) =>
  `ISA${elements.map((element, index) => `${separator}${changes[index + 1] ?? element}`).join('')}${terminator}`;

describe('readIsa', () => {
  it('reads the delimiters and the 16 elements of a well-formed ISA', () => {
    const text = `${isa()}GS*BE~`;

    const reading = readIsa(text);

    expect(reading).toEqual({
      status: 'read',
      delimiters: {
        element: '*',
        component: ':',
        repetition: '^',
        segment: '~',
      },
      segment: { id: 'ISA', elements },
      end: 106,
      issues: [],
    });
  });

  it('takes the element separator from the character after ISA', () => {
    const reading = readIsa(isa({ 16: '>' }, '|'));

    expect(reading.status === 'read' && reading.delimiters).toEqual({
      element: '|',
      component: '>',
      repetition: '^',
      segment: '~',
    });
  });

  it('accepts a line break as the segment terminator', () => {
    const reading = readIsa(isa({}, '*', '\n'));

    expect(reading.status === 'read' && reading.delimiters.segment).toBe('\n');
  });

  it('reads an ISA whose ISA06 is unpadded, and reports its length', () => {
    const text = isa({ 6: 'EDIGAMI-HCA' });

    const reading = readIsa(text);

    expect(reading.status).toBe('read');
    if (reading.status !== 'read') return;
    expect(reading.delimiters).toEqual({
      element: '*',
      component: ':',
      repetition: '^',
      segment: '~',
    });
    expect(reading.segment.elements[5]).toBe('EDIGAMI-HCA');
    expect(reading.end).toBe(102);
    expect(reading.issues).toEqual([
      expect.objectContaining({
        kind: 'invalid-isa-length',
        severity: 'error',
        segment: 'ISA',
        expected: 106,
        actual: 102,
        offset: 0,
        segmentNumber: 1,
      }),
    ]);
  });

  it('stops at a byte-order mark, reporting it as its UTF-8 bytes', () => {
    const reading = readIsa(`﻿${isa()}`);

    expect(reading).toEqual({
      status: 'stopped',
      issues: [
        expect.objectContaining({
          kind: 'bom',
          severity: 'error',
          segment: 'ISA',
          expected: 'ISA',
          actual: 'EF BB BF',
          offset: 0,
          segmentNumber: 1,
        }),
      ],
    });
  });

  it('stops when the text does not start with ISA', () => {
    const reading = readIsa('GS*BE*EDIGAMI-HCA~');

    expect(reading).toEqual({
      status: 'stopped',
      issues: [
        expect.objectContaining({
          kind: 'unknown-segment',
          segment: 'GS',
          allowed: ['ISA'],
          actual: 'GS',
          offset: 0,
          segmentNumber: 1,
        }),
      ],
    });
  });

  it.each([
    ['an element separator that is a letter', isa({}, 'X'), undefined],
    ['an element separator that is a digit', isa({}, '1'), undefined],
    ['an element separator that is a space', isa({}, ' '), undefined],
    ['a repetition separator that is a letter', isa({ 11: 'U' }), 'ISA11'],
    ['a repetition separator of two characters', isa({ 11: '^^' }), 'ISA11'],
    ['a component separator that is a digit', isa({ 16: '7' }), 'ISA16'],
    ['a segment terminator that is a space', isa({}, '*', ' '), undefined],
    [
      'a component separator equal to the repetition separator',
      isa({ 16: '^' }),
      'ISA16',
    ],
    [
      'a segment terminator equal to the component separator',
      isa({}, '*', ':'),
      undefined,
    ],
    [
      'a segment terminator found inside ISA06',
      isa({ 6: 'EDIGAMI~HCA    ' }),
      undefined,
    ],
    [
      'a component separator found inside ISA08',
      isa({ 8: 'EDIGAMI:UMP    ' }),
      'ISA16',
    ],
  ])('stops at %s', (_, text, element) => {
    const reading = readIsa(text);

    expect(reading.status).toBe('stopped');
    expect(reading.issues).toEqual([
      expect.objectContaining({
        kind: 'invalid-delimiters',
        severity: 'error',
        segment: 'ISA',
        segmentNumber: 1,
        ...(element === undefined ? {} : { element }),
      }),
    ]);
  });

  it('stops at an interchange version other than 00501, before checking ISA11', () => {
    const text = isa({ 11: 'U', 12: '00401' });

    const reading = readIsa(text);

    expect(reading).toEqual({
      status: 'stopped',
      issues: [
        expect.objectContaining({
          kind: 'unsupported-version',
          severity: 'error',
          segment: 'ISA',
          element: 'ISA12',
          expected: '00501',
          actual: '00401',
          offset: text.indexOf('*00401') + 1,
          segmentNumber: 1,
        }),
      ],
    });
  });

  it('asks for more text while the ISA is not complete', () => {
    const text = isa();

    for (let length = 0; length < text.length; length++) {
      expect(readIsa(text.slice(0, length)), `length ${length}`).toEqual({
        status: 'incomplete',
        issues: [],
      });
    }
  });
});

describe('readIsa on the envelope fixtures', async () => {
  const validIds = (await readdir(`${envelopeFolder}valid/`))
    .filter((name) => name.endsWith('.x12'))
    .map((name) => name.slice(0, -'.x12'.length));

  it.each(validIds)(
    'reads the delimiters of %s as its truth lists them',
    async (id) => {
      const text = await readFile(`${envelopeFolder}valid/${id}.x12`, 'utf8');
      const truth = JSON.parse(
        await readFile(`${envelopeFolder}valid/${id}.truth.json`, 'utf8'),
      ) as { delimiters: unknown };

      const reading = readIsa(text);

      expect(reading.issues).toEqual([]);
      expect(reading.status === 'read' && reading.delimiters).toEqual(
        truth.delimiters,
      );
    },
  );

  it('gives bom-crlf the issue its sidecar records', async () => {
    const text = await readFile(
      `${envelopeFolder}invalid/bom-crlf.x12`,
      'utf8',
    );
    const { error } = JSON.parse(
      await readFile(`${envelopeFolder}invalid/bom-crlf.error.json`, 'utf8'),
    ) as {
      error: {
        kind: string;
        segment: string;
        expected: string;
        actual: string;
      };
    };

    const reading = readIsa(text);

    expect(reading.status).toBe('stopped');
    expect(reading.issues).toEqual([expect.objectContaining(error)]);
  });
});
