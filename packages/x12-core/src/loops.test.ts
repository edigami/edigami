import { describe, expect, it } from 'vitest';
import { type LoopContent, LoopMatcher, matchLoops } from './loops.ts';
import type { PositionedSegment } from './reader.ts';
import { parseSegment } from './segments.ts';
import type { TransactionSetSpec } from './spec.ts';

/**
 * A made-up transaction set, not the 834's: a header, loop A once, then any
 * number of loop B, each with its own child loops C, D and E.
 */
const spec: TransactionSetSpec = {
  transactionSet: 'T01',
  implementation: 'TEST',
  content: [
    { segment: 'HDR', max: 1 },
    { segment: 'REF', max: 2 },
    {
      loop: 'A',
      max: 1,
      content: [
        { segment: 'NM1', qualifier: { position: 1, values: ['AA'] } },
        { segment: 'ADR', max: 1 },
      ],
    },
    {
      loop: 'B',
      content: [
        { segment: 'MEM' },
        { segment: 'REF', max: 1, qualifier: { position: 1, values: ['X'] } },
        { segment: 'REF', max: 1, qualifier: { position: 1, values: ['Y'] } },
        {
          loop: 'C',
          max: 1,
          content: [
            {
              segment: 'NM1',
              qualifier: { position: 1, values: ['CC', 'CD'] },
            },
            { segment: 'ADR', max: 1 },
          ],
        },
        {
          loop: 'D',
          content: [
            {
              segment: 'COV',
              elements: [
                {
                  position: 1,
                  type: 'ID',
                  codes: ['1', '2'],
                  description: 'coverage code',
                },
              ],
            },
            {
              segment: 'DTE',
              max: 2,
              elements: [{ position: 1, type: 'DT', description: 'date' }],
            },
          ],
        },
        { segment: 'BEG', max: 1 },
        { loop: 'E', content: [{ segment: 'ITM' }] },
        { segment: 'END', max: 1 },
      ],
    },
  ],
};

/**
 * Splits inline test text on `~`, and gives each segment its offset and
 * number as the reader would, as if ST were segment `first - 1` at offset 0.
 */
const segmentsOf = (text: string, first = 4): PositionedSegment[] => {
  let offset = 100;
  return text
    .split('~')
    .slice(0, -1)
    .map((segmentText, index) => {
      const segment = {
        ...parseSegment(segmentText),
        offset,
        segmentNumber: first + index,
      };
      offset += segmentText.length + 1;
      return segment;
    });
};

/** The tree with only loop IDs and segment text, to compare at a glance. */
type Shape = string | { readonly [loop: string]: readonly Shape[] };
const shapeOf = (content: readonly LoopContent[]): Shape[] =>
  content.map((item) =>
    'loop' in item
      ? { [item.loop]: shapeOf(item.content) }
      : [item.id, ...item.elements].join('*'),
  );

const match = (text: string) => matchLoops(segmentsOf(text), spec);

describe('matchLoops', () => {
  it('reads an empty transaction set', () => {
    expect(match('')).toEqual({ value: [], issues: [] });
  });

  it('places each segment in its loop', () => {
    const { value, issues } = match(
      'HDR~REF*1~NM1*AA~ADR~MEM~REF*X~NM1*CC~ADR~COV~DTE~BEG~ITM~END~',
    );
    expect(issues).toEqual([]);
    expect(shapeOf(value)).toEqual([
      'HDR',
      'REF*1',
      { A: ['NM1*AA', 'ADR'] },
      {
        B: [
          'MEM',
          'REF*X',
          { C: ['NM1*CC', 'ADR'] },
          { D: ['COV', 'DTE'] },
          'BEG',
          { E: ['ITM'] },
          'END',
        ],
      },
    ]);
  });

  it('keeps the segments themselves, with their positions', () => {
    const [header, loop] = match('HDR~MEM~').value;
    expect(header).toEqual({
      id: 'HDR',
      elements: [],
      offset: 100,
      segmentNumber: 4,
    });
    expect(loop).toMatchObject({
      loop: 'B',
      spec: spec.content[3],
      content: [{ id: 'MEM', offset: 104, segmentNumber: 5 }],
    });
  });

  it('starts a loop again on its opener, and returns to an outer loop', () => {
    const { value, issues } = match(
      'MEM~COV~DTE~DTE~COV~ITM~ITM~MEM~NM1*CD~COV~',
    );
    expect(issues).toEqual([]);
    expect(shapeOf(value)).toEqual([
      {
        B: [
          'MEM',
          { D: ['COV', 'DTE', 'DTE'] },
          { D: ['COV'] },
          { E: ['ITM'] },
          { E: ['ITM'] },
        ],
      },
      { B: ['MEM', { C: ['NM1*CD'] }, { D: ['COV'] }] },
    ]);
  });

  it('tells segment uses and loops apart by their qualifiers', () => {
    const { value, issues } = match('NM1*AA~MEM~REF*X~REF*Y~NM1*CC~');
    expect(issues).toEqual([]);
    expect(shapeOf(value)).toEqual([
      { A: ['NM1*AA'] },
      { B: ['MEM', 'REF*X', 'REF*Y', { C: ['NM1*CC'] }] },
    ]);
  });

  it('allows nothing the guide puts earlier in the same loop', () => {
    const { issues } = match('MEM~REF*Y~REF*X~');
    expect(issues).toMatchObject([
      { kind: 'unknown-segment', segment: 'REF', loop: 'B', actual: 'REF' },
    ]);
  });

  it.each([
    ['a segment', 'HDR~HDR~', 'HDR', undefined],
    ['a segment with a limit above 1', 'REF*1~REF*2~REF*3~', 'REF', undefined],
    ['a segment in a loop', 'MEM~COV~DTE~DTE~DTE~', 'DTE', 'D'],
    ['a loop', 'NM1*AA~NM1*AA~', 'NM1', 'A'],
    ['a child loop', 'MEM~NM1*CC~NM1*CD~', 'NM1', 'C'],
  ])('reports %s repeated past its max', (_, text, segment, loop) => {
    const { issues } = match(text);
    expect(issues).toMatchObject([{ kind: 'unknown-segment', segment }]);
    expect(issues[0]?.loop).toBe(loop);
  });

  it('reports a segment the spec has nowhere it sits, with what is allowed there', () => {
    const { issues } = match('HDR~MEM~REF*X~ZZZ*1~');
    expect(issues).toEqual([
      {
        kind: 'unknown-segment',
        severity: 'error',
        segment: 'ZZZ',
        loop: 'B',
        allowed: ['REF', 'NM1', 'COV', 'BEG', 'ITM', 'END', 'MEM'],
        actual: 'ZZZ',
        message: expect.any(String),
        offset: 114,
        segmentNumber: 7,
      },
    ]);
  });

  it('lists what the header allows, and names no loop there', () => {
    const { issues } = match('HDR~ZZZ~');
    expect(issues).toHaveLength(1);
    expect(issues[0]).not.toHaveProperty('loop');
    expect(issues[0]?.allowed).toEqual(['REF', 'NM1', 'MEM']);
  });

  it('reports a segment whose qualifier opens no loop there', () => {
    const { issues } = match('MEM~NM1*AA~');
    expect(issues).toMatchObject([
      { kind: 'unknown-segment', segment: 'NM1', loop: 'B', actual: 'NM1' },
    ]);
  });

  it('stays in its loop after an unknown segment, and keeps it in the tree', () => {
    const { value, issues } = match('MEM~COV~ZZZ~DTE~MEM~');
    expect(issues).toHaveLength(1);
    expect(shapeOf(value)).toEqual([
      { B: ['MEM', { D: ['COV', 'ZZZ', 'DTE'] }] },
      { B: ['MEM'] },
    ]);
  });

  it("checks each segment's elements where it is placed, opener included", () => {
    const [st] = segmentsOf('ST*T01*0001*TEST~', 3);
    const { value, issues } = matchLoops(
      segmentsOf('MEM~COV*9~DTE*20271332~DTE*20270101~'),
      spec,
      st,
    );
    expect(issues).toMatchObject([
      {
        kind: 'invalid-code',
        segment: 'COV',
        element: 'COV01',
        loop: 'D',
        allowed: ['1', '2'],
        actual: '9',
        transactionSetSegmentNumber: 3,
      },
      {
        kind: 'invalid-date',
        segment: 'DTE',
        element: 'DTE01',
        loop: 'D',
        actual: '20271332',
        transactionSetSegmentNumber: 4,
      },
    ]);
    // A bad value is still placed, and kept as sent.
    expect(shapeOf(value)).toEqual([
      { B: ['MEM', { D: ['COV*9', 'DTE*20271332', 'DTE*20270101'] }] },
    ]);
  });

  it('numbers issues inside the transaction set when given its ST', () => {
    const [st] = segmentsOf('ST*T01*0001*TEST~', 3);
    const { issues } = matchLoops(segmentsOf('HDR~ZZZ~'), spec, st);
    expect(issues).toMatchObject([
      { segmentNumber: 5, transactionSetSegmentNumber: 3 },
    ]);
  });
});

describe('LoopMatcher', () => {
  it('judges each segment as it comes, with no lookahead', () => {
    const matcher = new LoopMatcher(spec);
    const results = segmentsOf('MEM~ZZZ~COV~YYY~').map((segment) => [
      segment.id,
      matcher.push(segment).map((issue) => issue.actual),
    ]);
    expect(results).toEqual([
      ['MEM', []],
      ['ZZZ', ['ZZZ']],
      ['COV', []],
      ['YYY', ['YYY']],
    ]);
    expect(shapeOf(matcher.content)).toEqual([
      { B: ['MEM', 'ZZZ', { D: ['COV', 'YYY'] }] },
    ]);
  });
});

/**
 * Another made-up transaction set, with loops it recognizes but doesn't
 * read: K at the top, S in loop B, and T in loop D, inside B.
 */
const skipping: TransactionSetSpec = {
  transactionSet: 'T02',
  implementation: 'TEST',
  content: [
    { segment: 'HDR', max: 1 },
    {
      loop: 'K',
      max: 2,
      unsupported: true,
      content: [{ segment: 'NM1', qualifier: { position: 1, values: ['KK'] } }],
    },
    {
      loop: 'B',
      content: [
        { segment: 'MEM' },
        {
          loop: 'C',
          max: 1,
          content: [
            { segment: 'NM1', qualifier: { position: 1, values: ['CC'] } },
          ],
        },
        {
          loop: 'S',
          unsupported: true,
          content: [
            { segment: 'NM1', qualifier: { position: 1, values: ['SS'] } },
          ],
        },
        {
          loop: 'D',
          content: [
            {
              segment: 'COV',
              elements: [
                {
                  position: 1,
                  type: 'ID',
                  codes: ['1', '2'],
                  description: 'coverage code',
                },
              ],
            },
            {
              loop: 'T',
              unsupported: true,
              content: [
                {
                  segment: 'SUB',
                  elements: [
                    {
                      position: 1,
                      type: 'ID',
                      codes: ['1'],
                      description: 'subcode',
                    },
                  ],
                },
              ],
            },
          ],
        },
        { segment: 'END', max: 1 },
      ],
    },
  ],
};

const matchSkipping = (text: string) =>
  matchLoops(segmentsOf(text), skipping, segmentsOf('ST*T02*0001*TEST~', 3)[0]);

describe('matchLoops, with loops it recognizes but does not read', () => {
  it('reports one unsupported-loop per loop skipped, and keeps its segments in it', () => {
    const { value, issues } = matchSkipping(
      'HDR~NM1*KK~ACT~ADR~MEM~NM1*SS~PER~N3~COV~SUB*9~ZZZ~COV~MEM~',
    );
    expect(issues).toEqual([
      {
        kind: 'unsupported-loop',
        severity: 'error',
        segment: 'NM1',
        loop: 'K',
        actual: 'K',
        message: expect.any(String),
        offset: 104,
        segmentNumber: 5,
        transactionSetSegmentNumber: 3,
      },
      expect.objectContaining({ kind: 'unsupported-loop', loop: 'S' }),
      expect.objectContaining({
        kind: 'unsupported-loop',
        segment: 'SUB',
        loop: 'T',
        transactionSetSegmentNumber: 11,
      }),
    ]);
    // Unread, so nothing in a skipped loop is checked: not the SUB*9 whose
    // code isn't in SUB's list, nor the ZZZ the spec has nowhere. The COV
    // after it opens loop D again, around T, so the skipping ends there.
    expect(shapeOf(value)).toEqual([
      'HDR',
      { K: ['NM1*KK', 'ACT', 'ADR'] },
      {
        B: [
          'MEM',
          { S: ['NM1*SS', 'PER', 'N3'] },
          { D: ['COV', { T: ['SUB*9', 'ZZZ'] }] },
          { D: ['COV'] },
        ],
      },
      { B: ['MEM'] },
    ]);
  });

  it('ends the skipping at an opener of a loop at the same level, the same loop included', () => {
    const { value, issues } = matchSkipping('NM1*KK~NM1*KK~MEM~NM1*SS~COV~');
    expect(issues.map((issue) => issue.loop)).toEqual(['K', 'K', 'S']);
    expect(shapeOf(value)).toEqual([
      { K: ['NM1*KK'] },
      { K: ['NM1*KK'] },
      { B: ['MEM', { S: ['NM1*SS'] }, { D: ['COV'] }] },
    ]);
  });

  it('ends the skipping only at a loop opener: any other segment is skipped', () => {
    // END sits in loop B, around S, but opens no loop. NM1*CC opens loop C,
    // which the guide puts before S, so it opens nothing there either.
    const { value, issues } = matchSkipping('MEM~NM1*SS~END~NM1*CC~MEM~');
    expect(issues.map((issue) => issue.kind)).toEqual(['unsupported-loop']);
    expect(shapeOf(value)).toEqual([
      { B: ['MEM', { S: ['NM1*SS', 'END', 'NM1*CC'] }] },
      { B: ['MEM'] },
    ]);
  });

  it('returns no issue for a segment it skips, as each comes', () => {
    const matcher = new LoopMatcher(skipping);
    const results = segmentsOf('MEM~NM1*SS~ZZZ~COV*9~').map((segment) =>
      matcher.push(segment).map((issue) => issue.kind),
    );
    expect(results).toEqual([[], ['unsupported-loop'], [], ['invalid-code']]);
  });
});
