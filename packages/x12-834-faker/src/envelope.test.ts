import { describe, expect, it } from 'vitest';
import { plainDate } from './dates.ts';
import {
  type EnvelopeOptions,
  type FunctionalGroup,
  renderEnvelope,
  type TransactionSet,
} from './envelope.ts';
import { defaultDelimiters, oneLine, type Segment } from './segment.ts';
import { serialize } from './serialize.ts';

const set = (n: number): TransactionSet => ({
  code: '834',
  implementation: '005010X220A1',
  segments: Array.from({ length: n }, (_, i) => ({
    id: 'REF',
    elements: ['38', `EDIGAMI-POLICY-${i + 1}`],
  })),
});

const group = (...sets: TransactionSet[]): FunctionalGroup => ({
  functionalId: 'BE',
  senderCode: 'EDIGAMI-SENDER',
  receiverCode: 'EDIGAMI-RCVR',
  transactionSets: sets,
});

const base: EnvelopeOptions = {
  interchange: {
    senderQualifier: 'ZZ',
    senderId: 'EDIGAMI-SENDER',
    receiverQualifier: 'ZZ',
    receiverId: 'EDIGAMI-RCVR',
    usage: 'T',
  },
  asOf: plainDate(2026, 12, 10),
  time: '0930',
  groups: [group(set(1))],
  delimiters: defaultDelimiters,
};

const el = (segment: Segment | undefined, n: number): unknown =>
  segment?.elements[n - 1];

// An independent check of the envelope rules, written without the renderer's
// counters: walks the segments and compares each trailer with its header.
function checkEnvelope(segments: Segment[]): string[] {
  const problems: string[] = [];
  const [isaSeg, ...rest] = segments;
  const ieaSeg = rest.pop();
  if (isaSeg?.id !== 'ISA' || ieaSeg?.id !== 'IEA') {
    return ['missing ISA or IEA'];
  }
  let groups = 0;
  let gs: Segment | undefined;
  let sets = 0;
  let st: Segment | undefined;
  let inSet = 0;
  const stNumbers = new Set<unknown>();
  for (const s of rest) {
    if (s.id === 'GS') {
      gs = s;
      sets = 0;
      groups++;
    } else if (s.id === 'ST') {
      st = s;
      inSet = 1;
      sets++;
      if (stNumbers.has(el(s, 2))) problems.push(`ST02 ${el(s, 2)} repeats`);
      stNumbers.add(el(s, 2));
    } else if (s.id === 'SE') {
      inSet++;
      if (el(s, 1) !== String(inSet)) problems.push(`SE01 ${el(s, 1)}`);
      if (el(s, 2) !== el(st, 2)) problems.push(`SE02 ${el(s, 2)}`);
      inSet = 0;
    } else if (s.id === 'GE') {
      if (el(s, 1) !== String(sets)) problems.push(`GE01 ${el(s, 1)}`);
      if (el(s, 2) !== el(gs, 6)) problems.push(`GE02 ${el(s, 2)}`);
    } else {
      inSet++;
    }
  }
  if (el(ieaSeg, 1) !== String(groups)) problems.push(`IEA01 ${el(ieaSeg, 1)}`);
  if (el(ieaSeg, 2) !== el(isaSeg, 13)) problems.push(`IEA02 ${el(ieaSeg, 2)}`);
  return problems;
}

describe('renderEnvelope', () => {
  it('renders one transaction set (golden string)', () => {
    expect(serialize(renderEnvelope(base), defaultDelimiters, oneLine)).toBe(
      'ISA*00*          *00*          *ZZ*EDIGAMI-SENDER *ZZ*EDIGAMI-RCVR   *261210*0930*^*00501*000000001*0*T*:~' +
        'GS*BE*EDIGAMI-SENDER*EDIGAMI-RCVR*20261210*0930*1*X*005010X220A1~' +
        'ST*834*0001*005010X220A1~' +
        'REF*38*EDIGAMI-POLICY-1~' +
        'SE*3*0001~' +
        'GE*1*1~' +
        'IEA*1*000000001~',
    );
  });

  it('counts and numbers several groups and transaction sets', () => {
    const segments = renderEnvelope({
      ...base,
      controlNumber: 42,
      groups: [group(set(0), set(5)), group(set(2))],
    });
    expect(checkEnvelope(segments)).toEqual([]);
    const ids = segments.map((s) => s.id).join(' ');
    expect(ids).toBe(
      'ISA GS ST SE ST REF REF REF REF REF SE GE GS ST REF REF SE GE IEA',
    );
    const pick = (id: string): unknown[][] =>
      segments.filter((s) => s.id === id).map((s) => [...s.elements]);
    expect(pick('ST').map((e) => e[1])).toEqual(['0001', '0002', '0003']);
    expect(pick('SE')).toEqual([
      ['2', '0001'],
      ['7', '0002'],
      ['4', '0003'],
    ]);
    expect(pick('GS').map((e) => e[5])).toEqual(['1', '2']);
    expect(pick('GE')).toEqual([
      ['2', '1'],
      ['1', '2'],
    ]);
    expect(pick('IEA')).toEqual([['2', '000000042']]);
    expect(el(segments[0], 13)).toBe('000000042');
  });

  it('the envelope check catches a broken trailer', () => {
    const segments = renderEnvelope(base);
    const broken = segments.map((s) =>
      s.id === 'SE' ? { ...s, elements: ['4', '0001'] } : s,
    );
    expect(checkEnvelope(broken)).toEqual(['SE01 4']);
  });

  it('takes ISA09/10 and GS04/05 from asOf and time', () => {
    const segments = renderEnvelope({
      ...base,
      asOf: plainDate(2024, 2, 29),
      time: '2359',
    });
    expect([el(segments[0], 9), el(segments[0], 10)]).toEqual([
      '240229',
      '2359',
    ]);
    expect([el(segments[1], 4), el(segments[1], 5)]).toEqual([
      '20240229',
      '2359',
    ]);
  });

  it('defaults the time to 0000 and the control number to 1', () => {
    const { time: _, controlNumber: __, ...rest } = base;
    const segments = renderEnvelope(rest);
    expect(el(segments[0], 10)).toBe('0000');
    expect(el(segments[0], 13)).toBe('000000001');
  });

  it('is deterministic', () => {
    expect(renderEnvelope(base)).toEqual(renderEnvelope(base));
  });

  it('rejects bad input', () => {
    const bad: [Partial<EnvelopeOptions>, RegExp][] = [
      [{ groups: [] }, /at least one group/],
      [{ groups: [group()] }, /at least one transaction set/],
      [{ time: '2400' }, /HHMM/],
      [{ time: '930' }, /HHMM/],
      [{ controlNumber: 0 }, /ISA13/],
      [
        {
          groups: [group(set(1), { ...set(1), implementation: '005010X220' })],
        },
        /mixes/,
      ],
    ];
    for (const [options, message] of bad) {
      expect(() => renderEnvelope({ ...base, ...options })).toThrow(message);
    }
    for (const id of ['ISA', 'IEA', 'GS', 'GE', 'ST', 'SE']) {
      const body: TransactionSet = {
        ...set(1),
        segments: [{ id, elements: ['X'] }],
      };
      expect(() => renderEnvelope({ ...base, groups: [group(body)] })).toThrow(
        /renderer writes it/,
      );
    }
  });
});
