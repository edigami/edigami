import { X12Error } from '@edigami/x12-core';
import { describe, expect, it } from 'vitest';
import { parse, tryParse } from './parse.ts';

const isa =
  'ISA*00*          *00*          *ZZ*SENDER         *ZZ*RECEIVER       *261210*0930*^*00501*000000001*0*T*:~';

/** An 834 with `body` between BGN and SE, one segment per line. */
const file834 = (body: readonly string[]) =>
  [
    isa,
    'GS*BE*SENDER*RECEIVER*20261210*0930*1*X*005010X220A1~',
    'ST*834*0001*005010X220A1~',
    'BGN*00*REF-1*20261210*0930****2~',
    ...body.map((segment) => `${segment}~`),
    `SE*${body.length + 3}*0001~`,
    'GE*1*1~',
    'IEA*1*000000001~',
    '',
  ].join('\n');

const parties = ['N1*P5*SPONSOR*FI*S-1', 'N1*IN*PAYER*FI*P-1'];

const subscriber = [
  'INS*Y*18*021*28*A***FT',
  'REF*0F*900010001',
  'NM1*IL*1*LAST*FIRST****34*900010001',
  'DMG*D8*19800115*F',
  'HD*021**HLT*PLAN-A*EMP',
  'DTP*348*D8*20270101',
];

describe('tryParse', () => {
  it('reads the header, the parties and a member into the model', () => {
    const { value, issues } = tryParse(file834([...parties, ...subscriber]));
    expect(issues).toEqual([]);
    expect(value).toEqual({
      transactionSets: [
        {
          header: {
            purpose: '00',
            reference: 'REF-1',
            date: '2026-12-10',
            time: '0930',
            action: '2',
          },
          sponsor: { name: 'SPONSOR', idQualifier: 'FI', id: 'S-1' },
          payer: { name: 'PAYER', idQualifier: 'FI', id: 'P-1' },
          members: [
            {
              subscriber: true,
              relationship: '18',
              maintenanceType: '021',
              maintenanceReason: '28',
              benefitStatus: 'A',
              employmentStatus: 'FT',
              subscriberId: '900010001',
              name: { last: 'LAST', first: 'FIRST' },
              ssn: '900010001',
              demographics: { birthDate: '1980-01-15', gender: 'F' },
              coverages: [
                {
                  maintenanceType: '021',
                  insuranceLine: 'HLT',
                  plan: 'PLAN-A',
                  coverageLevel: 'EMP',
                  start: '2027-01-01',
                },
              ],
            },
          ],
        },
      ],
    });
  });

  it('reads loop 1000C, the brokers, and the 1100C account after one', () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        'N1*BO*AGENCY*FI*B-1',
        'ACT*ACCOUNT-1*****ACCOUNT-2',
        'N1*TV*TPA*94*T-1',
        ...subscriber,
      ]),
    );
    expect(issues).toEqual([]);
    expect(value.transactionSets[0]?.brokers).toEqual([
      {
        role: 'BO',
        name: 'AGENCY',
        idQualifier: 'FI',
        id: 'B-1',
        account: { number: 'ACCOUNT-1', secondNumber: 'ACCOUNT-2' },
      },
      { role: 'TV', name: 'TPA', idQualifier: '94', id: 'T-1' },
    ]);
  });

  it('reads an account with ACT01 only, and leaves brokers out when none is sent', () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        'N1*BO*AGENCY*FI*B-1',
        'ACT*ACCOUNT-1',
        ...subscriber,
      ]),
    );
    expect(issues).toEqual([]);
    expect(value.transactionSets[0]?.brokers?.[0]?.account).toEqual({
      number: 'ACCOUNT-1',
    });
    const none = tryParse(file834([...parties, ...subscriber]));
    expect(none.value.transactionSets[0]).not.toHaveProperty('brokers');
  });

  it('reads loop 2310, the providers under a coverage, in file order', () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        ...subscriber,
        'LX*1',
        'NM1*P3*2*CLINIC*****XX*NPI-1*72',
        'LX*2',
        'NM1*P3*1*LAST*FIRST*MIDDLE**JR*SV*SPN-1*25',
        'N3*400 TEST ST*SUITE 2',
        'N4*BOISE*ID*83702',
        'PER*IC**TE*2085550100*FX*2085550199',
        'PER*IC**EM*clinic@example.com',
        'PLA*2*1P*20270101**AI',
      ]),
    );
    expect(issues).toEqual([]);
    expect(
      value.transactionSets[0]?.members[0]?.coverages[0]?.providers,
    ).toEqual([
      {
        role: 'P3',
        entityType: '2',
        name: 'CLINIC',
        idQualifier: 'XX',
        id: 'NPI-1',
        relationship: '72',
      },
      {
        role: 'P3',
        entityType: '1',
        name: 'LAST',
        first: 'FIRST',
        middle: 'MIDDLE',
        suffix: 'JR',
        idQualifier: 'SV',
        id: 'SPN-1',
        relationship: '25',
        address: {
          lines: ['400 TEST ST', 'SUITE 2'],
          city: 'BOISE',
          state: 'ID',
          zip: '83702',
        },
        contact: [
          { type: 'TE', number: '2085550100' },
          { type: 'FX', number: '2085550199' },
          { type: 'EM', number: 'clinic@example.com' },
        ],
        change: { date: '2027-01-01', reason: 'AI' },
      },
    ]);
  });

  it('reports a 2310 PLA date that is not a real date, and keeps it as sent', () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        ...subscriber,
        'LX*1',
        'NM1*P3*2*CLINIC*****XX*NPI-1*72',
        'PLA*2*1P*20270230**22',
      ]),
    );
    expect(issues).toEqual([
      expect.objectContaining({
        kind: 'invalid-date',
        segment: 'PLA',
        element: 'PLA03',
        loop: '2310',
        actual: '20270230',
      }),
    ]);
    expect(
      value.transactionSets[0]?.members[0]?.coverages[0]?.providers?.[0]
        ?.change,
    ).toEqual({ date: '20270230', reason: '22' });
  });

  it("reads loop 2100A's PER into the member's contact, in file order", () => {
    const [ins, ref, nm1, ...rest] = subscriber;
    const { value, issues } = tryParse(
      file834([
        ...parties,
        ins ?? '',
        ref ?? '',
        nm1 ?? '',
        'PER*IP**TE*2085550100*AP*2085550101*EM*test@example.com',
        ...rest,
      ]),
    );
    expect(issues).toEqual([]);
    expect(value.transactionSets[0]?.members[0]?.contact).toEqual([
      { type: 'TE', number: '2085550100' },
      { type: 'AP', number: '2085550101' },
      { type: 'EM', number: 'test@example.com' },
    ]);
  });

  it("reads loop 2100A's ICM into the member's income", () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        ...subscriber.slice(0, 4),
        'ICM*7*900.50*40*LOC-1*G5',
        ...subscriber.slice(4),
      ]),
    );
    expect(issues).toEqual([]);
    expect(value.transactionSets[0]?.members[0]?.income).toEqual({
      frequency: '7',
      amount: '900.50',
      hours: '40',
      location: 'LOC-1',
      salaryGrade: 'G5',
    });
  });

  it("reads loop 2100A's AMTs into the member's amounts, in file order", () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        ...subscriber.slice(0, 4),
        'AMT*D2*20',
        'AMT*B9*125.50',
        ...subscriber.slice(4),
      ]),
    );
    expect(issues).toEqual([]);
    expect(value.transactionSets[0]?.members[0]?.amounts).toEqual([
      { qualifier: 'D2', amount: '20' },
      { qualifier: 'B9', amount: '125.50' },
    ]);
  });

  it("reads loop 2100A's HLH into the member's health", () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        ...subscriber.slice(0, 4),
        'HLH*T*70*180',
        ...subscriber.slice(4),
      ]),
    );
    expect(issues).toEqual([]);
    expect(value.transactionSets[0]?.members[0]?.health).toEqual({
      code: 'T',
      height: '70',
      weight: '180',
    });
  });

  it("reads loop 2100A's LUIs into the member's languages, in file order", () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        ...subscriber.slice(0, 4),
        'LUI*LE*spa**7',
        'LUI***Tagalog*5',
        ...subscriber.slice(4),
      ]),
    );
    expect(issues).toEqual([]);
    expect(value.transactionSets[0]?.members[0]?.languages).toEqual([
      { qualifier: 'LE', code: 'spa', use: '7' },
      { description: 'Tagalog', use: '5' },
    ]);
  });

  it('leaves languages out of a member that sends no LUI', () => {
    const { value } = tryParse(file834([...parties, ...subscriber]));
    expect(value.transactionSets[0]?.members[0]).not.toHaveProperty(
      'languages',
    );
  });

  it("reads loop 2000's other REFs into the member's references, in file order", () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        ...subscriber.slice(0, 2),
        'REF*1L*GROUP-1',
        'REF*17*RC-01',
        'REF*F6*1EG4TE5MK73',
        ...subscriber.slice(2),
      ]),
    );
    expect(issues).toEqual([]);
    const member = value.transactionSets[0]?.members[0];
    expect(member?.references).toEqual([{ qualifier: '17', id: 'RC-01' }]);
    expect(member?.medicareClaimNumber).toBe('1EG4TE5MK73');
  });

  it('leaves references out of a member that sends only REF*0F, REF*1L and REF*F6', () => {
    const { value } = tryParse(
      file834([
        ...parties,
        ...subscriber.slice(0, 2),
        'REF*1L*GROUP-1',
        'REF*F6*1EG4TE5MK73',
        ...subscriber.slice(2),
      ]),
    );
    expect(value.transactionSets[0]?.members[0]).not.toHaveProperty(
      'references',
    );
  });

  it("reads loop 2100A's N405 and N406 into the address's location", () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        ...subscriber.slice(0, 3),
        'N3*100 MAIN ST',
        'N4*OLYMPIA*WA*98501**CY*067',
        ...subscriber.slice(3),
      ]),
    );
    expect(issues).toEqual([]);
    expect(value.transactionSets[0]?.members[0]?.address).toEqual({
      lines: ['100 MAIN ST'],
      city: 'OLYMPIA',
      state: 'WA',
      zip: '98501',
      location: { qualifier: 'CY', id: '067' },
    });
  });

  it('leaves location out of an address whose N4 sends no N405 or N406', () => {
    const { value } = tryParse(
      file834([
        ...parties,
        ...subscriber.slice(0, 3),
        'N3*100 MAIN ST',
        'N4*OLYMPIA*WA*98501',
        ...subscriber.slice(3),
      ]),
    );
    expect(value.transactionSets[0]?.members[0]?.address).not.toHaveProperty(
      'location',
    );
  });

  it('reads DTP*303 in loops 2000 and 2300 and DTP*473 and *474 in 2000', () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        ...subscriber.slice(0, 2),
        'DTP*303*D8*20261215',
        'DTP*473*D8*20270101',
        'DTP*474*D8*20271231',
        ...subscriber.slice(2),
        'DTP*303*RD8*20270101-20270131',
      ]),
    );
    expect(issues).toEqual([]);
    const member = value.transactionSets[0]?.members[0];
    expect(member).toMatchObject({
      maintenanceEffectiveDate: '2026-12-15',
      medicaidStart: '2027-01-01',
      medicaidEnd: '2027-12-31',
    });
    expect(member?.coverages[0]?.maintenanceEffectiveDate).toEqual({
      start: '2027-01-01',
      end: '2027-01-31',
    });
  });

  it('leaves the maintenance effective and Medicaid dates out when not sent', () => {
    const { value } = tryParse(file834([...parties, ...subscriber]));
    const member = value.transactionSets[0]?.members[0];
    for (const key of [
      'maintenanceEffectiveDate',
      'medicaidStart',
      'medicaidEnd',
    ]) {
      expect(member).not.toHaveProperty(key);
    }
    expect(member?.coverages[0]).not.toHaveProperty('maintenanceEffectiveDate');
  });

  it('leaves health out of a member that sends no HLH', () => {
    const { value } = tryParse(file834([...parties, ...subscriber]));
    expect(value.transactionSets[0]?.members[0]).not.toHaveProperty('health');
  });

  it('leaves amounts out of a member that sends no AMT', () => {
    const { value } = tryParse(file834([...parties, ...subscriber]));
    expect(value.transactionSets[0]?.members[0]).not.toHaveProperty('amounts');
  });

  it('leaves income out of a member that sends no ICM', () => {
    const { value } = tryParse(file834([...parties, ...subscriber]));
    expect(value.transactionSets[0]?.members[0]).not.toHaveProperty('income');
  });

  it('leaves contact out of a member that sends no PER', () => {
    const { value } = tryParse(file834([...parties, ...subscriber]));
    expect(value.transactionSets[0]?.members[0]).not.toHaveProperty('contact');
  });

  it("reads loop 2300's AMTs into the coverage's amounts, in file order", () => {
    const { value, issues } = tryParse(
      file834([...parties, ...subscriber, 'AMT*FK*1850', 'AMT*P3*20.50']),
    );
    expect(issues).toEqual([]);
    const member = value.transactionSets[0]?.members[0];
    expect(member).not.toHaveProperty('amounts');
    expect(member?.coverages[0]?.amounts).toEqual([
      { qualifier: 'FK', amount: '1850' },
      { qualifier: 'P3', amount: '20.50' },
    ]);
  });

  it('leaves amounts out of a coverage that sends no AMT', () => {
    const { value } = tryParse(file834([...parties, ...subscriber]));
    expect(
      value.transactionSets[0]?.members[0]?.coverages[0],
    ).not.toHaveProperty('amounts');
  });

  it('leaves providers out of a coverage that sends no loop 2310', () => {
    const { value } = tryParse(file834([...parties, ...subscriber]));
    expect(
      value.transactionSets[0]?.members[0]?.coverages[0],
    ).not.toHaveProperty('providers');
  });

  it("reads loop 2320, the member's other insurance, with its 2330 loops", () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        ...subscriber,
        'COB*P*POLICY-1*1*1^35^89',
        'REF*6P*GROUP-1',
        'REF*SY*900010001',
        'DTP*344*D8*20250101',
        'DTP*345*D8*20261231',
        'NM1*IN*2*OTHER PAYER*****NI*NAIC-1',
        'N3*300 TEST ST',
        'N4*INDIANAPOLIS*IN*46204',
        'PER*CN**TE*3175550100',
        'NM1*36*2*OTHER EMPLOYER',
        'COB*U**5',
      ]),
    );
    expect(issues).toEqual([]);
    expect(
      value.transactionSets[0]?.members[0]?.coverages[0]?.otherInsurance,
    ).toEqual([
      {
        payerSequence: 'P',
        policyNumber: 'POLICY-1',
        coordination: '1',
        serviceTypes: ['1', '35', '89'],
        references: [
          { qualifier: '6P', id: 'GROUP-1' },
          { qualifier: 'SY', id: '900010001' },
        ],
        start: '2025-01-01',
        end: '2026-12-31',
        insurers: [
          {
            entity: 'IN',
            entityType: '2',
            name: 'OTHER PAYER',
            idQualifier: 'NI',
            id: 'NAIC-1',
            address: {
              lines: ['300 TEST ST'],
              city: 'INDIANAPOLIS',
              state: 'IN',
              zip: '46204',
            },
            contact: [{ type: 'TE', number: '3175550100' }],
          },
          { entity: '36', entityType: '2', name: 'OTHER EMPLOYER' },
        ],
      },
      { payerSequence: 'U', coordination: '5' },
    ]);
  });

  it("splits COB04 on the file's own repetition separator, ISA11", () => {
    const text = file834([...parties, ...subscriber, 'COB*S**1*1!35']).replace(
      '*^*00501*',
      '*!*00501*',
    );
    const { value, issues } = tryParse(text);
    expect(issues).toEqual([]);
    expect(
      value.transactionSets[0]?.members[0]?.coverages[0]?.otherInsurance?.[0]
        ?.serviceTypes,
    ).toEqual(['1', '35']);
  });

  it('leaves otherInsurance out of a coverage that sends no loop 2320', () => {
    const { value } = tryParse(file834([...parties, ...subscriber]));
    expect(
      value.transactionSets[0]?.members[0]?.coverages[0],
    ).not.toHaveProperty('otherInsurance');
  });

  it('reads the situational values the guide allows when they are sent', () => {
    const { value, issues } = tryParse(
      file834([
        'REF*38*POLICY-1',
        ...parties,
        'INS*N*19*021*28*A',
        'REF*0F*900010001',
        'REF*1L*GROUP-1',
        'NM1*IL*1*LAST*FIRST*M**JR',
        'N3*1 MAIN ST*APT 2',
        'N4*OLYMPIA*WA*98501',
        'DMG*D8*20100301*M',
        'HD*024**DEN*PLAN-D*FAM',
        'DTP*348*D8*20260101',
        'DTP*349*D8*20261231',
      ]),
    );
    expect(issues).toEqual([]);
    const [set] = value.transactionSets;
    expect(set?.header.policyNumber).toBe('POLICY-1');
    expect(set?.members).toEqual([
      {
        subscriber: false,
        relationship: '19',
        maintenanceType: '021',
        maintenanceReason: '28',
        benefitStatus: 'A',
        subscriberId: '900010001',
        groupNumber: 'GROUP-1',
        name: { last: 'LAST', first: 'FIRST', middle: 'M', suffix: 'JR' },
        address: {
          lines: ['1 MAIN ST', 'APT 2'],
          city: 'OLYMPIA',
          state: 'WA',
          zip: '98501',
        },
        demographics: { birthDate: '2010-03-01', gender: 'M' },
        coverages: [
          {
            maintenanceType: '024',
            insuranceLine: 'DEN',
            plan: 'PLAN-D',
            coverageLevel: 'FAM',
            start: '2026-01-01',
            end: '2026-12-31',
          },
        ],
      },
    ]);
  });

  it('reads loop 2100B, what a corrected member was known as before', () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        'INS*Y*18*001*25*A',
        'REF*0F*900010001',
        'NM1*74*1*NEWLAST*FIRST****34*900010001',
        'DMG*D8*19800115*F',
        'NM1*70*1*OLDLAST*FIRST*Q***34*900010009',
        'DMG*D8*19800116*F',
        'HD*001**HLT*PLAN-A*EMP',
        'DTP*348*D8*20270101',
      ]),
    );
    expect(issues).toEqual([]);
    const member = value.transactionSets[0]?.members[0];
    expect(member?.name).toEqual({ last: 'NEWLAST', first: 'FIRST' });
    expect(member?.incorrect).toEqual({
      name: { last: 'OLDLAST', first: 'FIRST', middle: 'Q' },
      ssn: '900010009',
      demographics: { birthDate: '1980-01-16', gender: 'F' },
    });
    expect(member?.coverages).toHaveLength(1);
  });

  it('reads loop 2100B with only the previous name', () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        'INS*Y*18*001*25*A',
        'REF*0F*900010001',
        'NM1*74*1*NEWLAST*FIRST',
        'DMG*D8*19800115*F',
        'NM1*70*1*OLDLAST*FIRST',
      ]),
    );
    expect(issues).toEqual([]);
    expect(value.transactionSets[0]?.members[0]?.incorrect).toEqual({
      name: { last: 'OLDLAST', first: 'FIRST' },
    });
  });

  it('reads loop 2100C, the mailing address, apart from the residence', () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        'INS*Y*18*001*AI*A',
        'REF*0F*900010001',
        'NM1*IL*1*LAST*FIRST',
        'N3*1 MAIN ST',
        'N4*OLYMPIA*WA*98501',
        'DMG*D8*19800115*F',
        'NM1*31*1',
        'N3*PO BOX 9',
        'N4*TUMWATER*WA*98512',
        'HD*001**HLT*PLAN-A*EMP',
        'DTP*348*D8*20270101',
      ]),
    );
    expect(issues).toEqual([]);
    const member = value.transactionSets[0]?.members[0];
    expect(member?.address).toEqual({
      lines: ['1 MAIN ST'],
      city: 'OLYMPIA',
      state: 'WA',
      zip: '98501',
    });
    expect(member?.mailingAddress).toEqual({
      lines: ['PO BOX 9'],
      city: 'TUMWATER',
      state: 'WA',
      zip: '98512',
    });
    expect(member).not.toHaveProperty('incorrect');
    expect(member).not.toHaveProperty('employers');
  });

  it("reads loop 2100D, the member's employers, in file order", () => {
    const [ins, ref, nm1, dmg, ...rest] = subscriber;
    const { value, issues } = tryParse(
      file834([
        ...parties,
        ins ?? '',
        ref ?? '',
        nm1 ?? '',
        dmg ?? '',
        'NM1*36*2*TEST EMPLOYER*****24*000000001',
        'PER*EP*PAT TEST*TE*3605550100*EM*hr@example.com',
        'N3*200 TEST ST*SUITE 4',
        'N4*OLYMPIA*WA*98501',
        'NM1*36*1*SECOND*SAM*Q**JR',
        'NM1*36*2',
        ...rest,
      ]),
    );
    expect(issues).toEqual([]);
    expect(value.transactionSets[0]?.members[0]?.employers).toEqual([
      {
        entityType: '2',
        name: 'TEST EMPLOYER',
        idQualifier: '24',
        id: '000000001',
        contactName: 'PAT TEST',
        contact: [
          { type: 'TE', number: '3605550100' },
          { type: 'EM', number: 'hr@example.com' },
        ],
        address: {
          lines: ['200 TEST ST', 'SUITE 4'],
          city: 'OLYMPIA',
          state: 'WA',
          zip: '98501',
        },
      },
      {
        entityType: '1',
        name: 'SECOND',
        first: 'SAM',
        middle: 'Q',
        suffix: 'JR',
      },
      { entityType: '2' },
    ]);
  });

  it('reads INS10 and loop 2200, a disabled member and their disabilities', () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        'INS*N*19*001*21*A*****Y',
        'REF*0F*900010001',
        'NM1*IL*1*LAST*CHILD',
        'DMG*D8*20100301*M',
        'DSB*3',
        'DTP*360*D8*20180301',
        'DSB*1',
        'DTP*360*D8*20260101',
        'DTP*361*D8*20260331',
        'HD*001**HLT*PLAN-A*ECH',
        'DTP*348*D8*20270101',
      ]),
    );
    expect(issues).toEqual([]);
    const member = value.transactionSets[0]?.members[0];
    expect(member?.disabled).toBe(true);
    expect(member?.disabilities).toEqual([
      { type: '3', start: '2018-03-01' },
      { type: '1', start: '2026-01-01', end: '2026-03-31' },
    ]);
    expect(member?.coverages).toHaveLength(1);
  });

  it('reads INS10 N as not disabled, and leaves both out when not sent', () => {
    const { value } = tryParse(
      file834([
        ...parties,
        'INS*N*19*001*21*A*****N',
        'REF*0F*900010001',
        'NM1*IL*1*LAST*CHILD',
        ...subscriber,
      ]),
    );
    const [child, adult] = value.transactionSets[0]?.members ?? [];
    expect(child?.disabled).toBe(false);
    expect(child).not.toHaveProperty('disabilities');
    expect(adult).not.toHaveProperty('disabled');
    expect(adult).not.toHaveProperty('disabilities');
  });

  it('reads loops 2700 and 2750, the reporting categories, after the coverages', () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        ...subscriber,
        'LS*2700',
        'LX*1',
        'N1*75*MCARE PRTD IND',
        'REF*ZZ*Y',
        'LX*2',
        'N1*75*MCARE PRTD DT',
        'DTP*007*D8*20270101',
        'LE*2700',
      ]),
    );
    expect(issues).toEqual([]);
    const member = value.transactionSets[0]?.members[0];
    expect(member?.coverages).toHaveLength(1);
    expect(member?.reportingCategories).toEqual([
      { name: 'MCARE PRTD IND', referenceQualifier: 'ZZ', reference: 'Y' },
      { name: 'MCARE PRTD DT', date: '2027-01-01' },
    ]);
  });

  it('ends the reporting categories at LE, and leaves them out when not sent', () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        ...subscriber,
        'LS*2700',
        'LX*1',
        'N1*75*CATEGORY',
        'LE*2700',
        ...subscriber,
      ]),
    );
    expect(issues).toEqual([]);
    const [first, second] = value.transactionSets[0]?.members ?? [];
    expect(first?.reportingCategories).toEqual([{ name: 'CATEGORY' }]);
    expect(second).not.toHaveProperty('reportingCategories');
  });

  it('reports an LX after LE: the categories have ended', () => {
    const { issues } = tryParse(
      file834([
        ...parties,
        ...subscriber,
        'LS*2700',
        'LX*1',
        'N1*75*CATEGORY',
        'LE*2700',
        'LX*2',
      ]),
    );
    expect(issues.map((issue) => [issue.kind, issue.segment])).toEqual([
      ['unknown-segment', 'LX'],
    ]);
  });

  it('reads Medicare, retirement and the coverage signature date and REF*17', () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        'INS*Y*18*001*04*A*C:1**FT',
        'REF*0F*900010001',
        'REF*F6*900010001A',
        'DTP*286*D8*20261231',
        'DTP*338*D8*20261101',
        ...subscriber.slice(2),
        'DTP*300*D8*20261120',
        'REF*17*     Y',
      ]),
    );
    expect(issues).toEqual([]);
    const member = value.transactionSets[0]?.members[0];
    expect(member).toMatchObject({
      medicarePlan: 'C',
      medicareClaimNumber: '900010001A',
      retirementDate: '2026-12-31',
      medicareStart: '2026-11-01',
    });
    expect(member?.coverages[0]).toMatchObject({
      start: '2027-01-01',
      signatureDate: '2026-11-20',
      clientReportingCategory: '     Y',
    });
  });

  it('reads INS12, the death date, and leaves the new values out when not sent', () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        ...subscriber,
        'INS*N*01*024*03*A******D8*20261203',
        'REF*0F*900010001',
        'NM1*IL*1*LAST*SPOUSE',
        'DMG*D8*19810220*M',
      ]),
    );
    expect(issues).toEqual([]);
    const [first, second] = value.transactionSets[0]?.members ?? [];
    expect(second?.deathDate).toBe('2026-12-03');
    for (const key of [
      'medicarePlan',
      'deathDate',
      'medicareClaimNumber',
      'retirementDate',
      'medicareStart',
    ]) {
      expect(first).not.toHaveProperty(key);
    }
    expect(first?.coverages[0]).not.toHaveProperty('signatureDate');
    expect(first?.coverages[0]).not.toHaveProperty('clientReportingCategory');
  });

  it('reads an RD8 period as its start and end', () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        ...subscriber.slice(0, 5),
        'DTP*348*RD8*20270101-20271231',
        'LS*2700',
        'LX*1',
        'N1*75*CATEGORY',
        'DTP*007*RD8*20270101-20270630',
        'LE*2700',
      ]),
    );
    expect(issues).toEqual([]);
    const member = value.transactionSets[0]?.members[0];
    expect(member?.coverages[0]?.start).toEqual({
      start: '2027-01-01',
      end: '2027-12-31',
    });
    expect(member?.reportingCategories?.[0]?.date).toEqual({
      start: '2027-01-01',
      end: '2027-06-30',
    });
  });

  it('reports a date that is not a real calendar date, and keeps it as sent', () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        ...subscriber.slice(0, 3),
        'DMG*D8*19800230*F',
        'HD*021**HLT*PLAN-A*EMP',
        'DTP*348*RD8*20270101-20271332',
      ]),
    );
    expect(issues).toEqual([
      expect.objectContaining({
        kind: 'invalid-date',
        segment: 'DMG',
        element: 'DMG02',
        loop: '2100A',
        actual: '19800230',
      }),
      expect.objectContaining({
        kind: 'invalid-date',
        segment: 'DTP',
        element: 'DTP03',
        loop: '2300',
        actual: '20270101-20271332',
      }),
    ]);
    const member = value.transactionSets[0]?.members[0];
    expect(member?.demographics?.birthDate).toBe('19800230');
    expect(member?.coverages[0]?.start).toBe('20270101-20271332');
  });

  // The guide's header: BGN, REF*38, DTP (file effective date) and QTY
  // (control totals), each but BGN situational, before loop 1000A.
  it('accepts the header DTP and QTY the guide allows after REF*38', () => {
    const header = [
      'REF*38*POLICY-1',
      'DTP*007*D8*20270101',
      'DTP*303*D8*20261201',
      'QTY*TO*1',
      'QTY*ET*1',
      'QTY*DT*0',
    ];
    const plain = tryParse(file834([...parties, ...subscriber]));
    const { value, issues } = tryParse(
      file834([...header, ...parties, ...subscriber]),
    );
    expect(issues).toEqual([]);
    expect(value.transactionSets[0]?.members).toEqual(
      plain.value.transactionSets[0]?.members,
    );
  });

  it('checks the date of the header DTP', () => {
    const { issues } = tryParse(
      file834(['DTP*007*D8*20270230', ...parties, ...subscriber]),
    );
    expect(issues).toEqual([
      expect.objectContaining({
        kind: 'invalid-date',
        segment: 'DTP',
        element: 'DTP03',
        actual: '20270230',
        transactionSetSegmentNumber: 3,
      }),
    ]);
  });

  it('reports a header DTP with a qualifier the header does not allow', () => {
    const { issues } = tryParse(
      file834(['DTP*348*D8*20270101', ...parties, ...subscriber]),
    );
    expect(issues).toEqual([
      expect.objectContaining({ kind: 'unknown-segment', segment: 'DTP' }),
    ]);
  });

  it.each([
    [
      'BGN08',
      'BGN*00*REF-1*20261210*0930****2',
      'BGN*00*REF-1*20261210*0930****9',
      '9',
    ],
    ['INS03', 'INS*Y*18*021*28*A***FT', 'INS*Y*18*999*28*A***FT', '999'],
    ['DMG03', 'DMG*D8*19800115*F', 'DMG*D8*19800115*X', 'X'],
    ['HD03', 'HD*021**HLT*PLAN-A*EMP', 'HD*021**XYZ*PLAN-A*EMP', 'XYZ'],
  ])(
    'reports a code not in the list of %s, and keeps it as sent',
    (element, good, bad, actual) => {
      const text = file834([...parties, ...subscriber]).replace(good, bad);
      const { value, issues } = tryParse(text);
      expect(issues).toEqual([
        expect.objectContaining({
          kind: 'invalid-code',
          element,
          actual,
          allowed: expect.any(Array),
          offset: text.indexOf(bad) + bad.indexOf(`*${actual}`) + 1,
        }),
      ]);
      expect(JSON.stringify(value)).toContain(`"${actual}"`);
    },
  );

  it('gives one member per INS and one coverage per HD, in file order', () => {
    const { value } = tryParse(
      file834([
        ...parties,
        ...subscriber,
        'HD*021**DEN*PLAN-D*EMP',
        'DTP*348*D8*20270101',
        'INS*N*01*021*28*A',
        'REF*0F*900010001',
        'NM1*IL*1*LAST*SPOUSE',
        'DMG*D8*19810220*M',
      ]),
    );
    const members = value.transactionSets[0]?.members ?? [];
    expect(members.map((m) => m.name.first)).toEqual(['FIRST', 'SPOUSE']);
    expect(members[0]?.coverages.map((c) => c.insuranceLine)).toEqual([
      'HLT',
      'DEN',
    ]);
    expect(members[1]?.coverages).toEqual([]);
  });

  it('keeps a date in a format other than D8 or RD8 as sent, unchecked', () => {
    const { value, issues } = tryParse(
      file834([...parties, ...subscriber.slice(0, 3), 'DMG*D6*800115*F']),
    );
    expect(issues).toEqual([]);
    expect(value.transactionSets[0]?.members[0]?.demographics).toEqual({
      birthDate: '800115',
      gender: 'F',
    });
  });

  it('reports a segment the spec does not allow, and reads the rest', () => {
    const { value, issues } = tryParse(
      file834([
        ...parties,
        ...subscriber.slice(0, 2),
        'ZZZ*1',
        ...subscriber.slice(2),
      ]),
    );
    expect(issues).toEqual([
      expect.objectContaining({
        kind: 'unknown-segment',
        segment: 'ZZZ',
        loop: '2000',
        actual: 'ZZZ',
        segmentNumber: 9,
        transactionSetSegmentNumber: 7,
      }),
    ]);
    expect(value.transactionSets[0]?.members[0]?.coverages).toHaveLength(1);
  });

  it('reports the envelope and reader issues too', () => {
    const text = file834([...parties, ...subscriber]);
    const cut = text.slice(0, text.indexOf('GE*'));
    const { issues } = tryParse(cut);
    expect(issues).toMatchObject([{ kind: 'truncated', actual: cut.length }]);
  });

  it('reports a count the envelope checks get wrong', () => {
    const text = file834([...parties, ...subscriber]).replace(
      /SE\*(\d+)\*/,
      (_, count: string) => `SE*${Number(count) + 1}*`,
    );
    const { issues } = tryParse(text);
    expect(issues).toMatchObject([
      { kind: 'se-count-mismatch', segment: 'SE', element: 'SE01' },
    ]);
  });

  it('reads every transaction set in the file', () => {
    const text = file834([...parties, ...subscriber]);
    const set = text.slice(text.indexOf('ST*'), text.indexOf('GE*'));
    const twice = text.replace(set, `${set}${set.replace(/0001/g, '0002')}`);
    const { value } = tryParse(twice.replace('GE*1*1', 'GE*2*1'));
    expect(value.transactionSets).toHaveLength(2);
  });

  it('throws only on a programmer error', () => {
    expect(() => tryParse(42 as unknown as string)).toThrow(TypeError);
  });
});

describe('versions inside the interchange', () => {
  const text = file834([...parties, ...subscriber]);
  const set = text.slice(text.indexOf('ST*'), text.indexOf('GE*'));
  const group = text.slice(text.indexOf('GS*'), text.indexOf('IEA*'));

  /** The file with a second transaction set, `second`, in its group. */
  const withSecondSet = (second: string) =>
    text.replace(set, `${set}${second}`).replace('GE*1*1', 'GE*2*1');

  /** The file with a second functional group, `second`, in its interchange. */
  const withSecondGroup = (second: string) =>
    text.replace(group, `${group}${second}`).replace('IEA*1', 'IEA*2');

  const secondSet = set.replace(/\*0001/g, '*0002');
  const secondGroup = group
    .replace('*1*X*', '*2*X*')
    .replace('GE*1*1', 'GE*1*2');

  it.each([
    ['another guide', 'ST*834*0002*005010X220~', '005010X220'],
    ['no guide', 'ST*834*0002~', ''],
  ])(
    'skips a transaction set with %s in ST03, and reads the others',
    (_, st, actual) => {
      const file = withSecondSet(
        secondSet.replace('ST*834*0002*005010X220A1~', st),
      );
      const { value, issues } = tryParse(file);
      expect(value.transactionSets).toHaveLength(1);
      expect(value.transactionSets[0]?.header.reference).toBe('REF-1');
      const at = file.indexOf('ST*834*0002') + 'ST*834*0002*'.length;
      expect(issues).toEqual([
        {
          kind: 'unsupported-version',
          severity: 'error',
          segment: 'ST',
          element: 'ST03',
          expected: '005010X220A1',
          actual,
          message: expect.stringContaining('005010X220A1'),
          offset: at,
          segmentNumber: 14,
        },
      ]);
    },
  );

  it('skips every transaction set in a group with another guide in GS08', () => {
    const file = withSecondGroup(
      secondGroup
        .replace('*2*X*005010X220A1~', '*2*X*005010X220~')
        .replace(/\*0001/g, '*0002'),
    );
    const { value, issues } = tryParse(file);
    expect(value.transactionSets).toHaveLength(1);
    const gs = file.indexOf('GS*', file.indexOf('GE*'));
    expect(issues).toEqual([
      {
        kind: 'unsupported-version',
        severity: 'error',
        segment: 'GS',
        element: 'GS08',
        expected: '005010X220A1',
        actual: '005010X220',
        message: expect.stringContaining('005010X220A1'),
        offset: file.indexOf('005010X220~', gs),
        segmentNumber: 15,
      },
    ]);
  });

  it('reports one issue for the group, not one per transaction set', () => {
    const file = text
      .replace(set, `${set}${secondSet}`)
      .replace('GE*1*1', 'GE*2*1')
      .replace('*1*X*005010X220A1~', '*1*X*005010X220~');
    const { value, issues } = tryParse(file);
    expect(value.transactionSets).toEqual([]);
    expect(issues).toMatchObject([
      { kind: 'unsupported-version', element: 'GS08' },
    ]);
  });

  it('does not check the body of a skipped transaction set', () => {
    const file = withSecondSet(
      secondSet
        .replace('ST*834*0002*005010X220A1~', 'ST*834*0002*005010X220~')
        .replace('DMG*D8*19800115*F', 'DMG*D8*19801315*F'),
    );
    const { issues } = tryParse(file);
    expect(issues).toMatchObject([
      { kind: 'unsupported-version', element: 'ST03' },
    ]);
  });
});

describe('parse', () => {
  it('returns the value when there is no issue', () => {
    const text = file834([...parties, ...subscriber]);
    expect(parse(text)).toEqual({ value: tryParse(text).value });
  });

  it('throws an X12Error holding every issue', () => {
    const text = file834([...parties, 'ZZZ*1', 'YYY*2', ...subscriber]);
    const { issues } = tryParse(text);
    expect(issues).toHaveLength(2);
    expect(() => parse(text)).toThrow(X12Error);
    try {
      parse(text);
    } catch (error) {
      expect((error as X12Error).issues).toEqual(issues);
    }
  });
});
