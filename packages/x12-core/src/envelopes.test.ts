import { describe, expect, it } from 'vitest';
import {
  type EnvelopeSpec,
  functionalGroupEnvelope,
  interchangeAcknowledgmentEnvelope,
  interchangeEnvelope,
  parseEnvelopes,
  standardEnvelopeSpecs,
  transactionSetEnvelope,
} from './envelopes.ts';
import type { PositionedSegment } from './reader.ts';
import { parseSegment } from './segments.ts';

/**
 * Splits inline test text, with no ISA delimiters to read, on `~`, and gives
 * each segment its offset and number as the reader would.
 */
const segmentsOf = (text: string): PositionedSegment[] => {
  let offset = 0;
  return text
    .split('~')
    .slice(0, -1)
    .map((segmentText, index) => {
      const segment = {
        ...parseSegment(segmentText),
        offset,
        segmentNumber: index + 1,
      };
      offset += segmentText.length + 1;
      return segment;
    });
};

describe('the standard envelopes', () => {
  it('use X12 names (RFC 00003, decision 10)', () => {
    expect(
      standardEnvelopeSpecs.map(({ name, opener, closer, within }) => ({
        name,
        opener,
        closer,
        within,
      })),
    ).toEqual([
      { name: 'interchange', opener: 'ISA', closer: 'IEA', within: undefined },
      {
        name: 'functional-group',
        opener: 'GS',
        closer: 'GE',
        within: 'interchange',
      },
      {
        name: 'transaction-set',
        opener: 'ST',
        closer: 'SE',
        within: 'functional-group',
      },
      {
        name: 'interchange-acknowledgment',
        opener: 'TA1',
        closer: undefined,
        within: 'interchange',
      },
    ]);
  });
});

describe('parseEnvelopes', () => {
  it('nests transaction sets inside functional groups inside an interchange', () => {
    const { value, issues } = parseEnvelopes(
      segmentsOf(
        'ISA*00~GS*BE*S*R*20261210*0800*1~ST*834*0001~BGN*00~SE*3*0001~ST*834*0002~SE*2*0002~GE*2*1~IEA*1~',
      ),
    );

    expect(issues).toEqual([]);
    const [interchange, ...rest] = value;
    expect(rest).toEqual([]);
    expect(interchange?.spec).toBe(interchangeEnvelope);
    expect(interchange?.closer?.id).toBe('IEA');

    const [group] = interchange?.content ?? [];
    expect(group).toMatchObject({
      spec: functionalGroupEnvelope,
      closer: { id: 'GE' },
    });

    const transactionSets = group && 'content' in group ? group.content : [];
    expect(transactionSets).toHaveLength(2);
    expect(transactionSets[0]).toMatchObject({
      spec: transactionSetEnvelope,
      opener: { id: 'ST', elements: ['834', '0001'], offset: 33 },
      content: [{ id: 'BGN', elements: ['00'], segmentNumber: 4 }],
      closer: { id: 'SE' },
    });
  });

  it('accepts an interchange acknowledgment standing alone in an interchange', () => {
    const { value, issues } = parseEnvelopes(
      segmentsOf('ISA*00~TA1*000000001*A~IEA*0~'),
    );

    expect(issues).toEqual([]);
    expect(value[0]?.content).toEqual([
      {
        spec: interchangeAcknowledgmentEnvelope,
        opener: {
          id: 'TA1',
          elements: ['000000001', 'A'],
          offset: 7,
          segmentNumber: 2,
        },
        content: [],
      },
    ]);
  });

  it('reads nothing from no segments', () => {
    expect(parseEnvelopes([])).toEqual({ value: [], issues: [] });
  });

  it.each([
    {
      fault: 'a functional group outside an interchange',
      text: 'GS*BE~GE*0~',
      segment: 'GS',
      allowed: ['ISA'],
      offset: 0,
      segmentNumber: 1,
    },
    {
      fault: 'a transaction set directly in an interchange',
      text: 'ISA~ST*834~SE*2~IEA*0~',
      segment: 'ST',
      allowed: ['GS', 'TA1', 'IEA'],
      offset: 4,
      segmentNumber: 2,
    },
    {
      fault: 'an interchange acknowledgment in a functional group',
      text: 'ISA~GS~TA1~GE*0~IEA*1~',
      segment: 'TA1',
      allowed: ['ST', 'GE'],
      offset: 7,
      segmentNumber: 3,
    },
    {
      fault: 'a closer out of order',
      text: 'ISA~GS~ST~GE~IEA*1~',
      segment: 'GE',
      allowed: ['SE'],
      offset: 10,
      segmentNumber: 4,
    },
    {
      fault: 'a closer with nothing open to close',
      text: 'ISA~SE~IEA*0~',
      segment: 'SE',
      allowed: ['GS', 'TA1', 'IEA'],
      offset: 4,
      segmentNumber: 2,
    },
    {
      fault: 'a stray segment',
      text: 'BGN*00~',
      segment: 'BGN',
      allowed: ['ISA'],
      offset: 0,
      segmentNumber: 1,
    },
  ])(
    'reports $fault as one unknown-segment issue',
    ({ text, segment, allowed, offset, segmentNumber }) => {
      const { issues } = parseEnvelopes(segmentsOf(text));

      expect(issues).toEqual([
        {
          kind: 'unknown-segment',
          severity: 'error',
          segment,
          allowed,
          actual: segment,
          message: expect.any(String),
          offset,
          segmentNumber,
        },
      ]);
    },
  );

  it('still nests an envelope that opens in the wrong place', () => {
    const { value } = parseEnvelopes(segmentsOf('ISA~ST*834~SE*1~IEA~'));

    expect(value).toMatchObject([
      {
        spec: interchangeEnvelope,
        content: [{ spec: transactionSetEnvelope, closer: { id: 'SE' } }],
        closer: { id: 'IEA' },
      },
    ]);
  });

  it('closes the envelope a closer out of order belongs to, and the ones inside it', () => {
    const { value } = parseEnvelopes(segmentsOf('ISA~GS~ST~BGN~GE~IEA~'));

    const [group] = value[0]?.content ?? [];
    expect(group).toMatchObject({
      spec: functionalGroupEnvelope,
      content: [{ spec: transactionSetEnvelope, content: [{ id: 'BGN' }] }],
      closer: { id: 'GE', segmentNumber: 5 },
    });
    expect(group && 'content' in group && group.content[0]).not.toHaveProperty(
      'closer',
    );
  });

  it('keeps a closer with nothing open to close as plain content', () => {
    const { value } = parseEnvelopes(segmentsOf('ISA~SE~IEA~'));

    expect(value[0]?.content).toMatchObject([{ id: 'SE' }]);
  });

  it('goes on after an issue, so one run reports them all', () => {
    const { issues } = parseEnvelopes(segmentsOf('BGN~ISA~ST~SE*2~TA1~IEA*0~'));

    expect(issues.map(({ segment }) => segment)).toEqual(['BGN', 'ST']);
  });

  it.each([
    ['the interchange is missing IEA', 'ISA~GS~GE*0~'],
    ['envelopes inside it are open too', 'ISA~GS~ST*834~'],
  ])('reports one truncated issue when %s', (_, text) => {
    const { issues } = parseEnvelopes(segmentsOf(text));

    expect(issues).toEqual([
      {
        kind: 'truncated',
        severity: 'error',
        segment: 'IEA',
        actual: text.length,
        message: expect.any(String),
        offset: text.length,
        segmentNumber: 4,
      },
    ]);
  });

  it('reports the truncated issue at the length given, past any line break', () => {
    const text = 'ISA~GS~GE*0~\n';
    const { issues } = parseEnvelopes(
      segmentsOf(text),
      standardEnvelopeSpecs,
      text.length,
    );

    expect(issues).toMatchObject([
      { kind: 'truncated', actual: text.length, offset: text.length },
    ]);
  });

  it('accepts custom envelope specs', () => {
    const loop: EnvelopeSpec = { name: 'loop', opener: 'LS', closer: 'LE' };
    const { value, issues } = parseEnvelopes(segmentsOf('LS~N1~LE~'), [loop]);

    expect(issues).toEqual([]);
    expect(value).toMatchObject([{ spec: loop, content: [{ id: 'N1' }] }]);
  });
});

describe('counts and control numbers', () => {
  const isa =
    'ISA*00*          *00*          *ZZ*S*ZZ*R*261210*0800*^*00501*000000101*0*T*:';
  const file = (...segments: string[]) => `${[isa, ...segments].join('~')}~`;
  const valid = [
    'GS*BE*S*R*20261210*0800*1*X*005010X220A1',
    'ST*834*0001*005010X220A1',
    'BGN*00*1*20261210',
    'SE*3*0001',
    'GE*1*1',
    'IEA*1*000000101',
  ];
  /** `valid` with the segment starting `id*` replaced. */
  const withSegment = (replacement: string) =>
    file(
      ...valid.map((segment) =>
        segment.startsWith(replacement.slice(0, replacement.indexOf('*') + 1))
          ? replacement
          : segment,
      ),
    );

  it('finds no issue when every count and control number matches', () => {
    expect(parseEnvelopes(segmentsOf(file(...valid))).issues).toEqual([]);
  });

  it.each([
    ['SE*4*0001', 'se-count-mismatch', 'SE01', 3, 4],
    [
      'SE*3*0002',
      'transaction-control-number-mismatch',
      'SE02',
      '0001',
      '0002',
    ],
    ['GE*2*1', 'ge-count-mismatch', 'GE01', 1, 2],
    ['GE*1*2', 'group-control-number-mismatch', 'GE02', '1', '2'],
    ['IEA*0*000000101', 'iea-count-mismatch', 'IEA01', 1, 0],
    [
      'IEA*1*101',
      'interchange-control-number-mismatch',
      'IEA02',
      '000000101',
      '101',
    ],
    ['SE*three*0001', 'se-count-mismatch', 'SE01', 3, 'three'],
  ])(
    'reports %s as one %s issue',
    (replacement, kind, element, expected, actual) => {
      const text = withSegment(replacement);
      const { issues } = parseEnvelopes(segmentsOf(text));

      const segmentOffset = text.indexOf(`~${replacement}~`) + 1;
      const elementOffset =
        segmentOffset +
        (element.endsWith('01')
          ? replacement.indexOf('*') + 1
          : replacement.lastIndexOf('*') + 1);
      expect(issues).toEqual([
        {
          kind,
          severity: 'error',
          segment: replacement.slice(0, replacement.indexOf('*')),
          element,
          expected,
          actual,
          message: expect.any(String),
          offset: elementOffset,
          segmentNumber: segmentsOf(text).find(
            (segment) => segment.offset === segmentOffset,
          )?.segmentNumber,
        },
      ]);
    },
  );

  it('counts every segment of a transaction set, ST and SE included', () => {
    const text = file(
      valid[0] ?? '',
      'ST*834*0001',
      'BGN*00',
      'REF*38*1',
      'DTP*007*D8*20261210',
      'SE*5*0001',
      'GE*1*1',
      'IEA*1*000000101',
    );
    expect(parseEnvelopes(segmentsOf(text)).issues).toEqual([]);
  });

  it('counts groups only in IEA01, not interchange acknowledgments', () => {
    const text = file('TA1*000000100*261210*0800*A*000', ...valid);
    expect(parseEnvelopes(segmentsOf(text)).issues).toEqual([]);
  });

  it('checks no count of an envelope a closer out of order closes', () => {
    const text = file(valid[0] ?? '', 'ST*834*0001', 'GE*1*1', valid[5] ?? '');
    const { issues } = parseEnvelopes(segmentsOf(text));

    expect(issues.map(({ kind, segment }) => [kind, segment])).toEqual([
      ['unknown-segment', 'GE'],
    ]);
  });
});
