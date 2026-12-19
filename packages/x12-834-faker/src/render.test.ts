import { describe, expect, it } from 'vitest';
import { plainDate } from './dates.ts';
import type { Enrollment834, Member } from './model.ts';
import { render834, render834Body } from './render.ts';
import { addSubscriberAloneModel } from './sample-model.ts';
import { defaultDelimiters, oneLine } from './segment.ts';
import { serialize } from './serialize.ts';

const base = addSubscriberAloneModel;
const subscriber = base.members[0] as Member;

/** The body as text, one segment per line, to keep expectations readable. */
function body(model: Enrollment834): string[] {
  return serialize(render834Body(model), defaultDelimiters, oneLine)
    .split('~')
    .filter((s) => s !== '');
}

function withMember(member: Member): Enrollment834 {
  return { ...base, members: [member] };
}

describe('render834Body', () => {
  it('maps every field of the base model', () => {
    expect(body(base)).toEqual([
      'BGN*00*EDIGAMI-0001*20261210*0930****2',
      'N1*P5*EDIGAMI TEST SPONSOR*FI*EDIGAMI-HCA',
      'N1*IN*EDIGAMI TEST PAYER*FI*EDIGAMI-UMP',
      'INS*Y*18*021*28*A***FT',
      'REF*0F*900010001',
      'REF*1L*EDIGAMI-GROUP-1',
      'NM1*IL*1*TESTNAME*TESTALPHA****34*900010001',
      'N3*100 TEST ST',
      'N4*OLYMPIA*WA*98501',
      'DMG*D8*19800115*F',
      'HD*021**HLT*EDIGAMI-UMP-CLASSIC*EMP',
      'DTP*348*D8*20270101',
    ]);
  });

  it('leaves out the segments and elements of missing optional fields', () => {
    const {
      employmentStatus: _e,
      groupNumber: _g,
      ssn: _s,
      address: _a,
      ...rest
    } = subscriber;
    expect(body(withMember({ ...rest, subscriber: false }))).toEqual([
      'BGN*00*EDIGAMI-0001*20261210*0930****2',
      'N1*P5*EDIGAMI TEST SPONSOR*FI*EDIGAMI-HCA',
      'N1*IN*EDIGAMI TEST PAYER*FI*EDIGAMI-UMP',
      'INS*N*18*021*28*A',
      'REF*0F*900010001',
      'NM1*IL*1*TESTNAME*TESTALPHA',
      'DMG*D8*19800115*F',
      'HD*021**HLT*EDIGAMI-UMP-CLASSIC*EMP',
      'DTP*348*D8*20270101',
    ]);
  });

  it('writes INS11 D8 and INS12 after an empty INS09 and INS10 for a death', () => {
    const lines = body(
      withMember({
        ...subscriber,
        maintenanceType: '024',
        maintenanceReason: '03',
        deathDate: plainDate(2026, 12, 3),
      }),
    );
    expect(lines.filter((l) => l.startsWith('INS*'))).toEqual([
      'INS*Y*18*024*03*A***FT***D8*20261203',
    ]);
  });

  it('writes INS10 after an empty INS09, with or without a death date', () => {
    const ins = (more: Partial<Member>) =>
      body(withMember({ ...subscriber, ...more })).filter((l) =>
        l.startsWith('INS*'),
      );
    expect(ins({ disabled: true })).toEqual(['INS*Y*18*021*28*A***FT**Y']);
    expect(ins({ disabled: false })).toEqual(['INS*Y*18*021*28*A***FT**N']);
    expect(
      ins({
        maintenanceType: '024',
        maintenanceReason: '03',
        disabled: true,
        deathDate: plainDate(2026, 12, 3),
      }),
    ).toEqual(['INS*Y*18*024*03*A***FT**Y*D8*20261203']);
  });

  it('writes INS06, then REF*F6, DTP*286 and DTP*338 after REF*1L, for a Medicare retiree', () => {
    const lines = body(
      withMember({
        ...subscriber,
        maintenanceType: '001',
        maintenanceReason: '04',
        medicarePlan: 'C',
        groupNumber: 'RZZZZZZ M',
        medicareClaimNumber: '900150015A',
        retirementDate: plainDate(2026, 12, 31),
        medicareStart: plainDate(2026, 11, 1),
      }),
    );
    const ins = lines.findIndex((l) => l.startsWith('INS*'));
    expect(lines.slice(ins, ins + 6)).toEqual([
      'INS*Y*18*001*04*A*C**FT',
      `REF*0F*${subscriber.subscriberId}`,
      'REF*1L*RZZZZZZ M',
      'REF*F6*900150015A',
      'DTP*286*D8*20261231',
      'DTP*338*D8*20261101',
    ]);
    expect(lines[ins + 6]).toMatch(/^NM1\*IL\*/);
  });

  it('writes loop 2200 after 2100C and before 2300', () => {
    const lines = body(
      withMember({
        ...subscriber,
        disabled: true,
        mailingAddress: {
          lines: ['PO BOX 1'],
          city: 'OLYMPIA',
          state: 'WA',
          zip: '98501',
        },
        disabilities: [
          {
            type: '1',
            start: plainDate(2026, 3, 1),
            end: plainDate(2026, 9, 30),
          },
          { type: '3', start: plainDate(2026, 10, 1) },
        ],
      }),
    );
    const from = lines.indexOf('NM1*31*1');
    expect(lines.slice(from + 3, from + 9)).toEqual([
      'DSB*1',
      'DTP*360*D8*20260301',
      'DTP*361*D8*20260930',
      'DSB*3',
      'DTP*360*D8*20261001',
      'HD*021**HLT*EDIGAMI-UMP-CLASSIC*EMP',
    ]);
  });

  it('writes loop 2700 after the last loop 2300, with the date for Part D Y', () => {
    const lines = body(
      withMember({
        ...subscriber,
        medicarePartD: { enrolled: true, date: plainDate(2027, 1, 1) },
      }),
    );
    const hd = lines.findIndex((l) => l.startsWith('HD*'));
    expect(lines.slice(hd + 2)).toEqual([
      'LS*2700',
      'LX*1',
      'N1*75*MCARE PRTD IND',
      'REF*ZZ*Y',
      'LX*2',
      'N1*75*MCARE PRTD DT',
      'DTP*007*D8*20270101',
      'LE*2700',
    ]);
  });

  it('writes loop 2700 without the date LX for Part D N', () => {
    const lines = body(
      withMember({ ...subscriber, medicarePartD: { enrolled: false } }),
    );
    expect(lines.slice(lines.indexOf('LS*2700'))).toEqual([
      'LS*2700',
      'LX*1',
      'N1*75*MCARE PRTD IND',
      'REF*ZZ*N',
      'LE*2700',
    ]);
  });

  it('writes the middle name, a second address line and the end date', () => {
    const lines = body(
      withMember({
        ...subscriber,
        name: { ...subscriber.name, middle: 'Q' },
        address: {
          lines: ['100 TEST ST', 'APT 1'],
          city: 'OLYMPIA',
          state: 'WA',
          zip: '98501',
        },
        coverages: subscriber.coverages.map((c) => ({
          ...c,
          end: plainDate(2027, 12, 31),
        })),
      }),
    );
    expect(lines).toContain('NM1*IL*1*TESTNAME*TESTALPHA*Q***34*900010001');
    expect(lines).toContain('N3*100 TEST ST*APT 1');
    expect(lines.slice(-3)).toEqual([
      'HD*021**HLT*EDIGAMI-UMP-CLASSIC*EMP',
      'DTP*348*D8*20270101',
      'DTP*349*D8*20271231',
    ]);
  });

  it('refuses a name that contains a delimiter of the file', () => {
    const name = { last: 'TEST*STAR', first: 'TESTALPHA' };
    expect(() => body(withMember({ ...subscriber, name }))).toThrow(
      "contains the delimiter '*': 'TEST*STAR'",
    );
  });

  it("writes a suffix in NM107, as in RFC 00002's example name", () => {
    const name = {
      last: "O'TESTNAME-BRAVO",
      first: 'TESTALPHA',
      suffix: 'JR',
    };
    expect(body(withMember({ ...subscriber, name }))).toContain(
      "NM1*IL*1*O'TESTNAME-BRAVO*TESTALPHA***JR*34*900010001",
    );
    const { ssn: _s, ...noSsn } = subscriber;
    expect(body(withMember({ ...noSsn, name }))).toContain(
      "NM1*IL*1*O'TESTNAME-BRAVO*TESTALPHA***JR",
    );
    expect(
      body(
        withMember({
          ...subscriber,
          incorrect: { name: { ...name, middle: 'Q', suffix: 'SR' } },
        }),
      ),
    ).toContain("NM1*70*1*O'TESTNAME-BRAVO*TESTALPHA*Q**SR");
  });

  it('writes loop 2100B after 2100A, and NM101 74 for the corrected name', () => {
    const lines = body(
      withMember({
        ...subscriber,
        maintenanceType: '001',
        incorrect: { name: { last: 'TESTOLD', first: 'TESTALPHA' } },
      }),
    );
    expect(lines.slice(6, 13)).toEqual([
      'NM1*74*1*TESTNAME*TESTALPHA****34*900010001',
      'N3*100 TEST ST',
      'N4*OLYMPIA*WA*98501',
      'DMG*D8*19800115*F',
      'NM1*70*1*TESTOLD*TESTALPHA',
      'HD*021**HLT*EDIGAMI-UMP-CLASSIC*EMP',
      'DTP*348*D8*20270101',
    ]);
  });

  it('writes loop 2100C after 2100B, with NM1*31 and its own N3 and N4', () => {
    const lines = body(
      withMember({
        ...subscriber,
        maintenanceType: '001',
        incorrect: { name: { last: 'TESTOLD', first: 'TESTALPHA' } },
        mailingAddress: {
          lines: ['PO BOX 100', 'ATTN TESTALPHA'],
          city: 'LACEY',
          state: 'WA',
          zip: '98503',
        },
      }),
    );
    expect(lines.slice(9, 14)).toEqual([
      'DMG*D8*19800115*F',
      'NM1*70*1*TESTOLD*TESTALPHA',
      'NM1*31*1',
      'N3*PO BOX 100*ATTN TESTALPHA',
      'N4*LACEY*WA*98503',
    ]);
    expect(lines[14]).toMatch(/^HD\*/);
  });

  it('writes loop 2100D after 2100C, with NM1*36 and PER*EP', () => {
    const lines = body(
      withMember({
        ...subscriber,
        mailingAddress: {
          lines: ['PO BOX 100'],
          city: 'LACEY',
          state: 'WA',
          zip: '98503',
        },
        employer: { name: 'EDIGAMI TEST SPONSOR', phone: '3605550163' },
      }),
    );
    const at = lines.indexOf('NM1*36*2*EDIGAMI TEST SPONSOR');
    expect(lines.slice(at - 1, at + 2)).toEqual([
      'N4*LACEY*WA*98503',
      'NM1*36*2*EDIGAMI TEST SPONSOR',
      'PER*EP**TE*3605550163',
    ]);
    expect(lines[at + 2]).toMatch(/^HD\*/);
  });

  it('writes loop 2100D without a PER when the employer has no phone', () => {
    const lines = body(
      withMember({ ...subscriber, employer: { name: 'EDIGAMI TEST SPONSOR' } }),
    );
    const at = lines.indexOf('NM1*36*2*EDIGAMI TEST SPONSOR');
    expect(at).toBeGreaterThan(0);
    expect(lines[at + 1]).toMatch(/^HD\*/);
  });

  it('writes the previous SSN and demographics in loop 2100B', () => {
    const lines = body(
      withMember({
        ...subscriber,
        incorrect: {
          name: { last: 'TESTOLD', first: 'TESTALPHA', middle: 'Q' },
          ssn: '900010009',
          demographics: { birthDate: plainDate(1980, 1, 16), gender: 'U' },
        },
      }),
    );
    expect(lines.slice(10, 12)).toEqual([
      'NM1*70*1*TESTOLD*TESTALPHA*Q***34*900010009',
      'DMG*D8*19800116*U',
    ]);
  });

  it('writes REF*17 after the coverage dates, five blanks and then the flag', () => {
    for (const [familyHsa, flag] of [
      [true, 'Y'],
      [false, 'N'],
    ] as const) {
      const lines = body(
        withMember({
          ...subscriber,
          coverages: subscriber.coverages.map((c) => ({
            ...c,
            insuranceLine: 'DEN' as const,
            plan: 'EDIGAMI-DELTACARE',
            end: plainDate(2027, 12, 31),
            familyHsa,
          })),
        }),
      );
      expect(lines.slice(-4)).toEqual([
        'HD*021**DEN*EDIGAMI-DELTACARE*EMP',
        'DTP*348*D8*20270101',
        'DTP*349*D8*20271231',
        `REF*17*     ${flag}`,
      ]);
    }
  });

  it('writes PER after the member name and before N3, with PER02 empty', () => {
    const lines = body(
      withMember({
        ...subscriber,
        contact: [
          { type: 'TE', number: '3605550100' },
          { type: 'EM', number: 'testa.testb@example.com' },
        ],
      }),
    );
    const at = lines.findIndex((l) => l.startsWith('PER*'));
    expect(lines.slice(at - 1, at + 2)).toEqual([
      'NM1*IL*1*TESTNAME*TESTALPHA****34*900010001',
      'PER*IP**TE*3605550100*EM*testa.testb@example.com',
      'N3*100 TEST ST',
    ]);
  });

  it('writes ICM after DMG and before loop 2100B', () => {
    const lines = body(
      withMember({
        ...subscriber,
        maintenanceType: '001',
        income: { frequency: '4', amount: '1850.50' },
        incorrect: { name: { last: 'TESTOLD', first: 'TESTALPHA' } },
      }),
    );
    const at = lines.indexOf('ICM*4*1850.50');
    expect(lines.slice(at - 1, at + 2)).toEqual([
      'DMG*D8*19800115*F',
      'ICM*4*1850.50',
      'NM1*70*1*TESTOLD*TESTALPHA',
    ]);
  });

  it('writes AMT after ICM and before loop 2100B, in the given order', () => {
    const lines = body(
      withMember({
        ...subscriber,
        maintenanceType: '001',
        income: { frequency: '4', amount: '1850' },
        amounts: [
          { qualifier: 'D2', amount: '20' },
          { qualifier: 'B9', amount: '40.25' },
        ],
        incorrect: { name: { last: 'TESTOLD', first: 'TESTALPHA' } },
      }),
    );
    const at = lines.indexOf('ICM*4*1850');
    expect(lines.slice(at, at + 4)).toEqual([
      'ICM*4*1850',
      'AMT*D2*20',
      'AMT*B9*40.25',
      'NM1*70*1*TESTOLD*TESTALPHA',
    ]);
  });

  it('writes HLH after AMT and before loop 2100B', () => {
    const lines = body(
      withMember({
        ...subscriber,
        maintenanceType: '001',
        amounts: [{ qualifier: 'D2', amount: '20' }],
        health: { code: 'T' },
        incorrect: { name: { last: 'TESTOLD', first: 'TESTALPHA' } },
      }),
    );
    const at = lines.indexOf('AMT*D2*20');
    expect(lines.slice(at, at + 3)).toEqual([
      'AMT*D2*20',
      'HLH*T',
      'NM1*70*1*TESTOLD*TESTALPHA',
    ]);
  });

  it('writes one LUI per language after HLH and before loop 2100B', () => {
    const lines = body(
      withMember({
        ...subscriber,
        maintenanceType: '001',
        health: { code: 'N' },
        languages: [
          { code: 'eng', use: '6' },
          { code: 'spa', use: '7' },
        ],
        incorrect: { name: { last: 'TESTOLD', first: 'TESTALPHA' } },
      }),
    );
    const at = lines.indexOf('HLH*N');
    expect(lines.slice(at, at + 4)).toEqual([
      'HLH*N',
      'LUI*LE*eng**6',
      'LUI*LE*spa**7',
      'NM1*70*1*TESTOLD*TESTALPHA',
    ]);
  });

  it('writes DTP*300 after the coverage dates and before REF*17', () => {
    const lines = body(
      withMember({
        ...subscriber,
        coverages: subscriber.coverages.map((c) => ({
          ...c,
          end: plainDate(2027, 12, 31),
          signatureDate: plainDate(2026, 11, 20),
          familyHsa: true,
        })),
      }),
    );
    expect(lines.slice(-4)).toEqual([
      'DTP*348*D8*20270101',
      'DTP*349*D8*20271231',
      'DTP*300*D8*20261120',
      'REF*17*     Y',
    ]);
  });

  it('writes AMT after the coverage dates and before REF*17, in the given order', () => {
    const lines = body(
      withMember({
        ...subscriber,
        coverages: subscriber.coverages.map((c) => ({
          ...c,
          signatureDate: plainDate(2026, 11, 20),
          amounts: [
            { qualifier: 'P3', amount: '20' },
            { qualifier: 'FK', amount: '1850.50' },
          ],
          familyHsa: false,
        })),
      }),
    );
    expect(lines.slice(-4)).toEqual([
      'DTP*300*D8*20261120',
      'AMT*P3*20',
      'AMT*FK*1850.50',
      'REF*17*     N',
    ]);
  });

  it('writes an N1*BO for each broker after the payer, in model order', () => {
    const lines = body({
      ...base,
      brokers: [
        { name: 'TEST PERSON', idQualifier: '94', id: 'EDIGAMI-P' },
        { name: 'TEST AGENCY', idQualifier: 'FI', id: 'EDIGAMI-A' },
      ],
    });
    expect(lines.slice(2, 5)).toEqual([
      'N1*IN*EDIGAMI TEST PAYER*FI*EDIGAMI-UMP',
      'N1*BO*TEST PERSON*94*EDIGAMI-P',
      'N1*BO*TEST AGENCY*FI*EDIGAMI-A',
    ]);
    expect(lines[5]).toMatch(/^INS\*/);
  });

  it("writes an ACT after a broker's N1*BO when it has an account", () => {
    const lines = body({
      ...base,
      brokers: [
        {
          name: 'TEST AGENCY',
          idQualifier: 'FI',
          id: 'EDIGAMI-A',
          account: { number: 'EDIGAMI-1', secondNumber: 'EDIGAMI-2' },
        },
        {
          name: 'TEST PERSON',
          idQualifier: '94',
          id: 'EDIGAMI-P',
          account: { number: 'EDIGAMI-3' },
        },
      ],
    });
    expect(lines.slice(3, 7)).toEqual([
      'N1*BO*TEST AGENCY*FI*EDIGAMI-A',
      'ACT*EDIGAMI-1*****EDIGAMI-2',
      'N1*BO*TEST PERSON*94*EDIGAMI-P',
      'ACT*EDIGAMI-3',
    ]);
    expect(lines[7]).toMatch(/^INS\*/);
  });

  it('writes loop 2310, LX*1 and NM1*P3, after REF*17', () => {
    const lines = body(
      withMember({
        ...subscriber,
        coverages: subscriber.coverages.map((c) => ({
          ...c,
          familyHsa: false,
          provider: {
            entityType: '2',
            name: 'TEST CLINIC',
            idQualifier: 'XX',
            id: 'EDIGAMI-PMP',
            relationship: '72',
          },
        })),
      }),
    );
    expect(lines.slice(-3)).toEqual([
      'REF*17*     N',
      'LX*1',
      'NM1*P3*2*TEST CLINIC*****XX*EDIGAMI-PMP*72',
    ]);
  });

  it('writes loop 2320, COB and its dates, then loop 2330, after loop 2310', () => {
    const lines = body(
      withMember({
        ...subscriber,
        coverages: subscriber.coverages.map((c) => ({
          ...c,
          provider: {
            entityType: '2',
            name: 'TEST CLINIC',
            idQualifier: 'XX',
            id: 'EDIGAMI-PMP',
            relationship: '72',
          },
          otherInsurance: [
            {
              payerSequence: 'S',
              policyNumber: 'EDIGAMI-OTHER',
              coordination: '1',
              start: plainDate(2025, 1, 1),
              end: plainDate(2026, 12, 31),
              insurer: { entity: 'IN', name: 'TEST INSURER' },
            },
            { payerSequence: 'U', coordination: '5' },
          ],
        })),
      }),
    );
    expect(lines.slice(-6)).toEqual([
      'NM1*P3*2*TEST CLINIC*****XX*EDIGAMI-PMP*72',
      'COB*S*EDIGAMI-OTHER*1',
      'DTP*344*D8*20250101',
      'DTP*345*D8*20261231',
      'NM1*IN*2*TEST INSURER',
      'COB*U**5',
    ]);
  });

  it('writes members and coverages in model order', () => {
    const dental = {
      ...(subscriber.coverages[0] as Member['coverages'][number]),
      insuranceLine: 'DEN' as const,
      plan: 'EDIGAMI-DEN',
    };
    const second: Member = {
      ...subscriber,
      name: { last: 'TESTNAME', first: 'TESTBETA' },
    };
    const lines = body({
      ...base,
      members: [
        { ...subscriber, coverages: [...subscriber.coverages, dental] },
        second,
      ],
    });
    expect(lines.filter((l) => /^(INS|NM1|HD)\*/.test(l))).toEqual([
      'INS*Y*18*021*28*A***FT',
      'NM1*IL*1*TESTNAME*TESTALPHA****34*900010001',
      'HD*021**HLT*EDIGAMI-UMP-CLASSIC*EMP',
      'HD*021**DEN*EDIGAMI-DEN*EMP',
      'INS*Y*18*021*28*A***FT',
      'NM1*IL*1*TESTNAME*TESTBETA****34*900010001',
      'HD*021**HLT*EDIGAMI-UMP-CLASSIC*EMP',
    ]);
  });
});

describe('render834', () => {
  it('wraps the body in one BE group with ST03 005010X220A1', () => {
    const segments = render834(base);
    const ids = segments.map((s) => s.id);
    expect(ids.slice(0, 3)).toEqual(['ISA', 'GS', 'ST']);
    expect(ids.slice(-3)).toEqual(['SE', 'GE', 'IEA']);
    expect(segments[1]?.elements.slice(0, 3)).toEqual([
      'BE',
      'EDIGAMI-HCA',
      'EDIGAMI-UMP',
    ]);
    expect(segments[2]?.elements).toEqual(['834', '0001', '005010X220A1']);
    expect(segments.slice(3, -3)).toEqual(render834Body(base));
  });
});
