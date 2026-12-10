import { describe, expect, it } from 'vitest';
import {
  type Delimiters,
  defaultDelimiters,
  type IsaFields,
  isa,
  linePerSegment,
  oneLine,
  type Segment,
} from './segment.ts';
import { serialize } from './serialize.ts';

const isaFields: IsaFields = {
  senderQualifier: 'ZZ',
  senderId: 'EDIGAMI-SENDER',
  receiverQualifier: 'ZZ',
  receiverId: 'EDIGAMI-RCVR',
  date: '261210',
  time: '0930',
  controlNumber: 1,
  usage: 'T',
};

const goldenIsa =
  'ISA*00*          *00*          *ZZ*EDIGAMI-SENDER *ZZ*EDIGAMI-RCVR   *261210*0930*^*00501*000000001*0*T*:~';

const body: Segment[] = [
  { id: 'ST', elements: ['834', '0001', '005010X220A1'] },
  { id: 'REF', elements: ['38', 'EDIGAMI-POLICY-1'] },
];

describe('serialize', () => {
  it('pads the ISA to 106 characters', () => {
    const text = serialize(
      [isa(isaFields, defaultDelimiters)],
      defaultDelimiters,
      oneLine,
    );
    expect(text).toBe(goldenIsa);
    expect(text).toHaveLength(106);
  });

  it('writes all segments on one line', () => {
    const text = serialize(
      [isa(isaFields, defaultDelimiters), ...body],
      defaultDelimiters,
      oneLine,
    );
    expect(text).toBe(
      `${goldenIsa}ST*834*0001*005010X220A1~REF*38*EDIGAMI-POLICY-1~`,
    );
  });

  it('writes one segment per line with LF', () => {
    expect(serialize(body, defaultDelimiters, linePerSegment)).toBe(
      'ST*834*0001*005010X220A1~\nREF*38*EDIGAMI-POLICY-1~\n',
    );
  });

  it('writes CRLF and a BOM', () => {
    expect(
      serialize(body, defaultDelimiters, { newline: 'crlf', bom: true }),
    ).toBe('﻿ST*834*0001*005010X220A1~\r\nREF*38*EDIGAMI-POLICY-1~\r\n');
  });

  it('uses other delimiters, ISA11 and ISA16 included', () => {
    const d: Delimiters = {
      element: '|',
      component: '>',
      repetition: '{',
      segment: '!',
    };
    const text = serialize(
      [
        isa(isaFields, d),
        { id: 'HD', elements: ['021', '', 'HLT'] },
        { id: 'DMG', elements: ['D8', '19800229', ['A', 'B']] },
      ],
      d,
      oneLine,
    );
    expect(text).toBe(
      'ISA|00|          |00|          |ZZ|EDIGAMI-SENDER |ZZ|EDIGAMI-RCVR   |261210|0930|{|00501|000000001|0|T|>!' +
        'HD|021||HLT!DMG|D8|19800229|A>B!',
    );
  });

  it('drops trailing empty elements and components, but keeps inner ones', () => {
    const segments: Segment[] = [
      { id: 'NM1', elements: ['IL', '1', 'DOE', '', '', '', '', '', ''] },
      { id: 'HI', elements: [['ABK', 'Z000', '', ''], ''] },
      { id: 'LS', elements: [] },
    ];
    expect(serialize(segments, defaultDelimiters, oneLine)).toBe(
      'NM1*IL*1*DOE~HI*ABK:Z000~LS~',
    );
  });

  it('writes an empty segment list as an empty string, or a lone BOM', () => {
    expect(serialize([], defaultDelimiters, oneLine)).toBe('');
    expect(serialize([], defaultDelimiters, { newline: 'lf', bom: true })).toBe(
      '﻿',
    );
  });

  it('rejects a value that contains a delimiter or a line break', () => {
    for (const value of ['A*B', 'A:B', 'A^B', 'A~B', 'A\nB', 'A\rB']) {
      expect(() =>
        serialize(
          [{ id: 'N3', elements: [value] }],
          defaultDelimiters,
          oneLine,
        ),
      ).toThrow(/N301/);
    }
    expect(() =>
      serialize(
        [{ id: 'HI', elements: [['ABK', 'Z*1']] }],
        defaultDelimiters,
        oneLine,
      ),
    ).toThrow(/HI01-2/);
  });

  it('rejects bad delimiters', () => {
    const bad: Delimiters[] = [
      { ...defaultDelimiters, element: '**' },
      { ...defaultDelimiters, element: '' },
      { ...defaultDelimiters, component: 'A' },
      { ...defaultDelimiters, repetition: '5' },
      { ...defaultDelimiters, segment: ' ' },
      { ...defaultDelimiters, segment: '\n' },
      { ...defaultDelimiters, component: '*' },
    ];
    for (const d of bad) {
      expect(() => serialize(body, d, oneLine)).toThrow(RangeError);
    }
  });

  it('rejects a bad segment ID', () => {
    for (const id of ['', 'S', 'st', 'NM12', '1NM']) {
      expect(() =>
        serialize([{ id, elements: ['X'] }], defaultDelimiters, oneLine),
      ).toThrow(/segment ID/);
    }
  });

  it('rejects an ISA that is not fixed-width or does not match the delimiters', () => {
    const good = isa(isaFields, defaultDelimiters);
    const withElement = (i: number, value: string): Segment => ({
      id: 'ISA',
      elements: good.elements.map((e, j) => (j === i ? value : e)),
    });
    const cases: [Segment, RegExp][] = [
      [{ id: 'ISA', elements: good.elements.slice(0, 15) }, /16 elements/],
      [withElement(5, 'EDIGAMI-SENDER'), /ISA06 must be exactly 15/],
      [withElement(10, '|'), /ISA11/],
      [withElement(15, '>'), /ISA16/],
      [withElement(5, 'EDIGAMI*SENDER '), /ISA06 contains/],
      [
        {
          id: 'ISA',
          elements: good.elements.map((e, j) => (j === 0 ? ['0', '0'] : e)),
        },
        /composite/,
      ],
    ];
    for (const [segment, message] of cases) {
      expect(() => serialize([segment], defaultDelimiters, oneLine)).toThrow(
        message,
      );
    }
  });
});

describe('isa', () => {
  it('fills defaults and pads every element to its width', () => {
    expect(isa(isaFields, defaultDelimiters).elements).toEqual([
      '00',
      '          ',
      '00',
      '          ',
      'ZZ',
      'EDIGAMI-SENDER ',
      'ZZ',
      'EDIGAMI-RCVR   ',
      '261210',
      '0930',
      '^',
      '00501',
      '000000001',
      '0',
      'T',
      ':',
    ]);
  });

  it('zero-pads the control number', () => {
    const at = (controlNumber: number): unknown =>
      isa({ ...isaFields, controlNumber }, defaultDelimiters).elements[12];
    expect(at(42)).toBe('000000042');
    expect(at(999_999_999)).toBe('999999999');
  });

  it('rejects values that do not fit', () => {
    const bad: Partial<IsaFields>[] = [
      { senderId: 'EDIGAMI-SENDER-1' },
      { authorization: 'EDIGAMI-AUTH' },
      { date: '2612100' },
      { date: '26121' },
      { time: '9:30' },
      { controlNumber: 0 },
      { controlNumber: 1_000_000_000 },
      { controlNumber: 1.5 },
    ];
    for (const fields of bad) {
      expect(() => isa({ ...isaFields, ...fields }, defaultDelimiters)).toThrow(
        RangeError,
      );
    }
  });
});
