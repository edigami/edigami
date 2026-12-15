import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { type ReaderItem, readSegments } from './reader.ts';

// A synthetic ISA: 106 characters, `*` `^` `:` and `~` as its delimiters.
const isa =
  'ISA*00*          *00*          *ZZ*EDIGAMI-HCA    *ZZ*EDIGAMI-UMP    *261214*1200*^*00501*000000109*0*P*:~';

const read = (...chunks: string[]) => [...readSegments(chunks)];

const segmentsIn = (items: readonly ReaderItem[]) =>
  items.filter((item) => item.type === 'segment');

const idsIn = (items: readonly ReaderItem[]) =>
  segmentsIn(items).map((segment) => segment.id);

describe('readSegments', () => {
  it('yields the delimiters, then each segment with its position', () => {
    expect(isa).toHaveLength(106);

    expect(read(`${isa}GS*BE*1~ST*834*0001~`)).toEqual([
      {
        type: 'delimiters',
        delimiters: {
          element: '*',
          component: ':',
          repetition: '^',
          segment: '~',
        },
      },
      expect.objectContaining({
        type: 'segment',
        id: 'ISA',
        offset: 0,
        segmentNumber: 1,
      }),
      {
        type: 'segment',
        id: 'GS',
        elements: ['BE', '1'],
        offset: 106,
        segmentNumber: 2,
      },
      {
        type: 'segment',
        id: 'ST',
        elements: ['834', '0001'],
        offset: 114,
        segmentNumber: 3,
      },
    ]);
  });

  it.each([
    ['CRLF', '\r\n'],
    ['LF', '\n'],
    ['CR', '\r'],
  ])('skips a %s right after a terminator', (_, lineBreak) => {
    const items = read(`${isa}${lineBreak}GS*1~${lineBreak}ST*2~${lineBreak}`);

    expect(idsIn(items)).toEqual(['ISA', 'GS', 'ST']);
    expect(segmentsIn(items)[2]?.offset).toBe(106 + 2 * lineBreak.length + 5);
    expect(items.some((item) => item.type === 'unterminated')).toBe(false);
  });

  it('skips only one line break: the next is data', () => {
    expect(idsIn(read(`${isa}GS*1~\n\nST*2~`))).toEqual(['ISA', 'GS', '\nST']);
  });

  it('skips one extra line break when the terminator is itself one', () => {
    const lfIsa = `${isa.slice(0, -1)}\n`;

    expect(idsIn(read(`${lfIsa}GS*1\nST*2\n\nSE*3\n`))).toEqual([
      'ISA',
      'GS',
      'ST',
      'SE',
    ]);
  });

  it('keeps a space or a tab inside an element as data', () => {
    expect(segmentsIn(read(`${isa}NM1*IL* Doe\t*\tJane ~`))[1]).toMatchObject({
      id: 'NM1',
      elements: ['IL', ' Doe\t', '\tJane '],
    });
  });

  it('yields an ISA issue that does not stop reading before the ISA', () => {
    const short = isa.replace('EDIGAMI-HCA    ', 'EDIGAMI-HCA');
    const items = read(`${short}GS*1~`);

    expect(items.map((item) => item.type)).toEqual([
      'delimiters',
      'issue',
      'segment',
      'segment',
    ]);
    expect(items[1]).toMatchObject({ issue: { kind: 'invalid-isa-length' } });
    expect(segmentsIn(items)[1]).toMatchObject({ id: 'GS', offset: 102 });
  });

  it('yields only the issue when the ISA stops reading', () => {
    expect(read(`﻿${isa}GS*1~`)).toEqual([
      { type: 'issue', issue: expect.objectContaining({ kind: 'bom' }) },
    ]);
  });

  it('yields nothing for empty text', () => {
    expect(read()).toEqual([]);
    expect(read('', '')).toEqual([]);
  });

  it('yields the text left after the last terminator as unterminated', () => {
    expect(read(`${isa}GS*1~\r\nIEA*1*0000`).at(-1)).toEqual({
      type: 'unterminated',
      text: 'IEA*1*0000',
      offset: 113,
      segmentNumber: 3,
    });
  });

  it('yields an ISA cut short as unterminated', () => {
    expect(read(isa.slice(0, 50))).toEqual([
      {
        type: 'unterminated',
        text: isa.slice(0, 50),
        offset: 0,
        segmentNumber: 1,
      },
    ]);
  });

  it('skips a CR at the end of the text', () => {
    expect(read(`${isa}GS*1~\r`).at(-1)).toMatchObject({ id: 'GS' });
  });

  it('waits for the next chunk to tell CR from CRLF', () => {
    expect(read(`${isa}GS*1~\r`, '\nST*2~')).toEqual(
      read(`${isa}GS*1~\r\nST*2~`),
    );
  });

  it('counts offsets across chunks', () => {
    expect(read(isa.slice(0, 3), isa.slice(3), 'GS', '*1~ST*2~')).toEqual(
      read(`${isa}GS*1~ST*2~`),
    );
  });
});

const fixtureFolders = [
  '../../../fixtures/x12/envelope/valid/',
  '../../../fixtures/x12/834/005010X220A1/valid/',
].map((folder) => fileURLToPath(new URL(folder, import.meta.url)));

const validFixtures = (
  await Promise.all(
    fixtureFolders.map(async (folder) =>
      (
        await readdir(folder)
      )
        .filter((name) => name.endsWith('.x12'))
        .map((name) => ({ name, path: `${folder}${name}` })),
    ),
  )
).flat();

/** Splits `text` at each of `at`, in order. */
const splitAt = (text: string, at: readonly number[]) =>
  [0, ...at, text.length]
    .slice(1)
    .map((end, index, ends) =>
      text.slice(index === 0 ? 0 : ends[index - 1], end),
    );

describe('every valid fixture', () => {
  it('has fixtures to read', () => {
    expect(validFixtures.length).toBeGreaterThan(9);
  });

  describe.each(validFixtures)('$name', ({ path }) => {
    const readText = async () => {
      const text = await readFile(path, 'utf8');
      const whole = read(text);
      const [first] = whole;
      if (first?.type !== 'delimiters') throw new Error('no delimiters');
      return { text, whole, delimiters: first.delimiters };
    };

    it('reads with no issue and nothing unterminated', async () => {
      const { whole } = await readText();

      expect(
        whole.filter((item) => item.type !== 'segment').map((i) => i.type),
      ).toEqual(['delimiters']);
      expect(idsIn(whole).at(-1)).toBe('IEA');
    });

    it('puts each segment at its offset, numbered from 1', async () => {
      const { text, whole, delimiters } = await readText();
      const { element } = delimiters;

      segmentsIn(whole).forEach((segment, index) => {
        const written = [segment.id, ...segment.elements].join(element);
        expect(
          text.slice(segment.offset, segment.offset + written.length),
        ).toBe(written);
        expect(segment.segmentNumber).toBe(index + 1);
      });
    });

    // RFC 00003, decision 7: the chunk-boundary guard.
    it('reads the same in chunks split at awkward points', async () => {
      const { text, whole, delimiters } = await readText();
      const crlf = text.indexOf('\r\n');
      const insideSegment = text.indexOf(delimiters.segment, 200) - 3;
      const at = [
        2,
        50,
        105,
        106,
        insideSegment,
        ...(crlf === -1 ? [] : [crlf + 1]),
      ]
        .filter((point) => point > 0 && point < text.length)
        .sort((a, b) => a - b);

      expect(read(...splitAt(text, at))).toEqual(whole);
    });

    it('reads the same one character at a time', async () => {
      const { text, whole } = await readText();

      expect(read(...text)).toEqual(whole);
    });
  });
});
