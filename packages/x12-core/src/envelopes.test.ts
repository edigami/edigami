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
import { parseSegment } from './segments.ts';

/** Splits inline test text, with no ISA delimiters to read, on `~`. */
const segmentsOf = (text: string) =>
  text
    .split('~')
    .filter((s) => s !== '')
    .map((s) => parseSegment(s));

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
    const [interchange, ...rest] = parseEnvelopes(
      segmentsOf(
        'ISA*00~GS*BE*1~ST*834*0001~BGN*00~SE*3*0001~ST*834*0002~SE*2*0002~GE*2*1~IEA*1~',
      ),
    );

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
      opener: { id: 'ST', elements: ['834', '0001'] },
      content: [{ id: 'BGN', elements: ['00'] }],
      closer: { id: 'SE' },
    });
  });

  it('accepts an interchange acknowledgment standing alone in an interchange', () => {
    const [interchange] = parseEnvelopes(
      segmentsOf('ISA*00~TA1*000000001*A~IEA*0~'),
    );

    expect(interchange?.content).toEqual([
      {
        spec: interchangeAcknowledgmentEnvelope,
        opener: { id: 'TA1', elements: ['000000001', 'A'] },
        content: [],
      },
    ]);
  });

  it.each([
    [
      'a functional group outside an interchange',
      'GS*BE~GE*0~',
      /GS must sit inside interchange/,
    ],
    [
      'a transaction set directly in an interchange',
      'ISA~ST*834~SE*1~IEA~',
      /ST must sit inside functional-group/,
    ],
    [
      'an interchange acknowledgment in a functional group',
      'ISA~GS~TA1~GE~IEA~',
      /TA1 must sit inside interchange/,
    ],
    [
      'a closer out of order',
      'ISA~GS~ST~GE~IEA~',
      /GE doesn't close transaction-set/,
    ],
    ['a missing closer', 'ISA~GS~GE~', /interchange is missing IEA/],
    ['a stray segment', 'BGN*00~', /BGN sits outside every envelope/],
  ])('rejects %s', (_, text, message) => {
    expect(() => parseEnvelopes(segmentsOf(text))).toThrow(message);
  });

  it('accepts custom envelope specs', () => {
    const loop: EnvelopeSpec = { name: 'loop', opener: 'LS', closer: 'LE' };
    const [envelope] = parseEnvelopes(segmentsOf('LS~N1~LE~'), [loop]);

    expect(envelope).toMatchObject({ spec: loop, content: [{ id: 'N1' }] });
  });
});
