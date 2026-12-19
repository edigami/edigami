// The transaction set spec for `005010X220A1` (RFC 00003, decision 4): the
// loops and segments the 834 guide defines, written by hand in advance.
//
// Each entry's `source` says where it comes from. `HCA-4.12 #N` is row N of
// the SORT column of the HCA PEBB/SEBB 834 companion guide v4.12, as the
// faker cites it. `pyx12` is pyx12's `834.5010.X220.A1.xml` map, read as a
// reference only, for structure the companion guide doesn't show: which loop
// a segment sits in and how often it may repeat. `WAHBE-2025 p.N` is page N,
// as its footer numbers it, of the Washington Health Benefit Exchange 834
// companion guide (2025), for a segment HCA doesn't send. `IHCP-6.8 p.N` is
// page N of the Indiana Health Coverage Programs 834 companion guide v6.8,
// for a segment neither HCA nor WAHBE sends. `BCI-1.3 p.N` is page N of the
// Blue Cross of Idaho 834 companion guide v1.3, cited alongside the others.
// `APEX-1.1 p.N` is page N, by the PDF's own count, of the Apex Health
// Solutions 834 companion guide v1.1, whose footers have no page numbers.
//
// It reads the loops the fixtures use: the header, 1000A, 1000B, 1000C with
// its 1100C, and in loop 2000 the loops 2100A, 2100B, 2100C, 2100D, 2200,
// 2300 with its 2310 and 2320 (and the 2330 inside it), 2700 and 2750. The
// header also allows the DTP and QTY the guide defines, from the pyx12 map,
// though HCA sends neither.
//
// It recognizes, but doesn't read, the loops no fixture uses (decision 6):
// 2100E–H. Each holds only its opener, from the pyx12 map, as no guide we
// have shows them. The parser reports each as `unsupported-loop` and skips
// it.
//
// Elements are listed only where something checks them (decision 6): the
// code lists of BGN08, INS03, DMG03 and HD03, and the dates.
import type {
  ElementSpec,
  LoopSpec,
  SegmentUse,
  TransactionSetSpec,
} from '@edigami/x12-core';
import {
  actionCodes,
  genderCodes,
  insuranceLineCodes,
  maintenanceTypeCodes,
} from './codes.ts';

/** An `ID` element checked against one of the tables in `codes.ts`. */
const coded = (
  position: number,
  table: Readonly<Record<string, string>>,
  description: string,
): ElementSpec => ({
  position,
  type: 'ID',
  codes: Object.keys(table),
  description,
});

/** A date sent as text, with the element at `format` naming its format. */
const dated = (
  position: number,
  format: number,
  description: string,
): ElementSpec => ({
  position,
  type: 'AN',
  formatQualifier: format,
  description,
});

/** DTP03, the date or period, in the format DTP02 names (`D8`, `RD8`). */
const dtpElements: readonly ElementSpec[] = [dated(3, 2, 'date')];

/** DMG02, the birth date, with DMG01 `D8`, and DMG03, the gender code. */
const dmgElements: readonly ElementSpec[] = [
  dated(2, 1, 'birth date'),
  coded(3, genderCodes, 'gender code'),
];

/** A loop recognized but not read: only its opener, from the pyx12 map. */
const unread = (
  loop: string,
  segment: string,
  values: readonly string[] | undefined,
): LoopSpec => ({
  loop,
  unsupported: true,
  source: `pyx12 ${loop}`,
  content: [
    {
      segment,
      ...(values === undefined ? {} : { qualifier: { position: 1, values } }),
      source: `pyx12 ${loop} ${segment}`,
    },
  ],
});

/**
 * Loop 1100C: the broker's or TPA's account (ACT), at most one per broker.
 * Of the guides, only Blue Cross of Idaho has it: the account number in
 * ACT01 and a second, optional one in ACT06.
 */
const brokerAccount1100C: LoopSpec = {
  loop: '1100C',
  max: 1,
  source: 'pyx12 1100C; BCI-1.3 p.9',
  content: [{ segment: 'ACT', source: 'pyx12 1100C ACT; BCI-1.3 p.9' }],
};

/**
 * Loop 1000C: a broker or TPA (N1*BO, N1*TV), with its account (1100C).
 * WAHBE sends up to two, the broker agency (N103 `FI`) and the broker
 * person (N103 `94`).
 */
const broker1000C: LoopSpec = {
  loop: '1000C',
  max: 2,
  source: 'pyx12 1000C; WAHBE-2025 pp.30–31; BCI-1.3 p.9',
  content: [
    {
      segment: 'N1',
      qualifier: { position: 1, values: ['BO', 'TV'] },
      source: 'pyx12 1000C N1; WAHBE-2025 pp.30–31; BCI-1.3 p.9',
    },
    brokerAccount1100C,
  ],
};

/**
 * Loop 2100D: the member's employer (NM1*36), with its contact and address,
 * up to three per member. Apex asks for the employer's name and phone
 * (APEX-1.1 p.11); pyx12 also allows its N3 and N4.
 */
const employer2100D: LoopSpec = {
  loop: '2100D',
  max: 3,
  source: 'pyx12 2100D; APEX-1.1 p.11',
  content: [
    {
      segment: 'NM1',
      max: 1,
      qualifier: { position: 1, values: ['36'] },
      source: 'pyx12 2100D NM1; APEX-1.1 p.11',
    },
    { segment: 'PER', max: 1, source: 'pyx12 2100D PER; APEX-1.1 p.11' },
    { segment: 'N3', max: 1, source: 'pyx12 2100D N3' },
    { segment: 'N4', max: 1, source: 'pyx12 2100D N4' },
  ],
};

/**
 * Loops 2100E–H: the member's school, custodial parent, responsible person
 * and drop-off location.
 */
const memberParties2100: readonly LoopSpec[] = [
  unread('2100E', 'NM1', ['M8']),
  unread('2100F', 'NM1', ['S3']),
  unread('2100G', 'NM1', [
    '6Y',
    '9K',
    'E1',
    'EI',
    'EXS',
    'GB',
    'GD',
    'J6',
    'LR',
    'QD',
    'S1',
    'TZ',
    'X4',
  ]),
  unread('2100H', 'NM1', ['45']),
];

/**
 * Loop 2310: a provider of the coverage, such as the member's primary care
 * provider, opened by LX. Indiana sends the primary medical provider, NM1*P3
 * (IHCP-6.8 p.38); Idaho also accepts its address, phone and change reason.
 * NM101 takes every code pyx12 lists, though both guides send only `P3`.
 */
const provider2310: LoopSpec = {
  loop: '2310',
  max: 30,
  source: 'pyx12 2310; IHCP-6.8 p.38; BCI-1.3 pp.19–21',
  content: [
    {
      segment: 'LX',
      max: 1,
      source: 'pyx12 2310 LX; IHCP-6.8 p.38; BCI-1.3 p.19',
    },
    {
      segment: 'NM1',
      max: 1,
      qualifier: {
        position: 1,
        values: ['1X', '3D', '80', 'FA', 'OD', 'P3', 'QA', 'QN', 'Y2'],
      },
      source: 'pyx12 2310 NM1; IHCP-6.8 p.38; BCI-1.3 p.19',
    },
    { segment: 'N3', max: 2, source: 'pyx12 2310 N3; BCI-1.3 p.20' },
    { segment: 'N4', max: 1, source: 'pyx12 2310 N4; BCI-1.3 p.20' },
    { segment: 'PER', max: 2, source: 'pyx12 2310 PER; BCI-1.3 p.20' },
    {
      segment: 'PLA',
      max: 1,
      elements: [
        { position: 3, type: 'DT', description: 'provider effective date' },
      ],
      source: 'pyx12 2310 PLA; BCI-1.3 p.21',
    },
  ],
};

/**
 * Loop 2330: who provides the member's other insurance, an employer, group
 * or insurer (NM1*36, *GW, *IN), with its address and contact. Apex asks
 * for the other carrier's name (APEX-1.1 p.12); Indiana sends the loop
 * outside the Healthy Indiana Plan (IHCP-6.8 p.39).
 */
const coordinationEntity2330: LoopSpec = {
  loop: '2330',
  max: 3,
  source: 'pyx12 2330; IHCP-6.8 p.39; APEX-1.1 p.12',
  content: [
    {
      segment: 'NM1',
      max: 1,
      qualifier: { position: 1, values: ['36', 'GW', 'IN'] },
      source: 'pyx12 2330 NM1; IHCP-6.8 p.39; APEX-1.1 p.12',
    },
    { segment: 'N3', max: 1, source: 'pyx12 2330 N3' },
    { segment: 'N4', max: 1, source: 'pyx12 2330 N4' },
    { segment: 'PER', max: 1, source: 'pyx12 2330 PER' },
  ],
};

/**
 * Loop 2320: other insurance the member has, opened by COB, with its
 * references, its dates (DTP*344, *345) and its 2330. Indiana sends up to
 * five for HHW, HCC and PATH (IHCP-6.8 p.39); Apex asks for the policy
 * number and the dates "if available" (APEX-1.1 p.12).
 */
const coordination2320: LoopSpec = {
  loop: '2320',
  max: 5,
  source: 'pyx12 2320; IHCP-6.8 p.39; APEX-1.1 p.12',
  content: [
    {
      segment: 'COB',
      max: 1,
      source: 'pyx12 2320 COB; IHCP-6.8 p.39; APEX-1.1 p.12',
    },
    { segment: 'REF', max: 4, source: 'pyx12 2320 REF; IHCP-6.8 p.39' },
    {
      segment: 'DTP',
      max: 2,
      elements: dtpElements,
      source: 'pyx12 2320 DTP; IHCP-6.8 p.39; APEX-1.1 p.12',
    },
    coordinationEntity2330,
  ],
};

/** Loop 1000A: the sponsor, the employer or agency offering the coverage. */
const sponsor1000A: LoopSpec = {
  loop: '1000A',
  max: 1,
  source: 'HCA-4.12 #56–58; pyx12 1000A',
  content: [
    {
      segment: 'N1',
      qualifier: { position: 1, values: ['P5'] },
      source: 'HCA-4.12 #56–58',
    },
  ],
};

/** Loop 1000B: the payer, the carrier that receives the file. */
const payer1000B: LoopSpec = {
  loop: '1000B',
  max: 1,
  source: 'HCA-4.12 #63–64; pyx12 1000B',
  content: [
    {
      segment: 'N1',
      qualifier: { position: 1, values: ['IN'] },
      source: 'HCA-4.12 #63–64',
    },
  ],
};

/**
 * Loop 2100A: the member's name, contact, residence address, demographics,
 * income, amounts and health information. NM101 is `IL`, or `74` (corrected insured) when loop
 * 2100B follows.
 */
const memberName2100A: LoopSpec = {
  loop: '2100A',
  max: 1,
  source: 'pyx12 2100A; WAHBE-2025 pp.34–35; BCI-1.3 pp.13–14',
  content: [
    {
      segment: 'NM1',
      qualifier: { position: 1, values: ['IL', '74'] },
      // WAHBE describes the corrected member, NM101 74, on p.39.
      source: 'pyx12 2100A NM1; WAHBE-2025 p.34; WAHBE-2025 p.39; BCI-1.3 p.13',
    },
    // HCA doesn't send PER; WAHBE sends it on the subscriber.
    {
      segment: 'PER',
      max: 1,
      source: 'pyx12 2100A PER; WAHBE-2025 pp.33–34',
    },
    { segment: 'N3', max: 1, source: 'HCA-4.12 #132–142' },
    { segment: 'N4', max: 1, source: 'HCA-4.12 #132–142' },
    {
      segment: 'DMG',
      max: 1,
      elements: dmgElements,
      source: 'pyx12 2100A DMG; WAHBE-2025 p.35; BCI-1.3 p.14',
    },
    // HCA and WAHBE don't send ICM; Indiana sends it for HIP members.
    {
      segment: 'ICM',
      max: 1,
      source: 'pyx12 2100A ICM; IHCP-6.8 p.18',
    },
    // HCA and WAHBE don't send AMT; Indiana sends it for HIP members.
    {
      segment: 'AMT',
      max: 7,
      source: 'pyx12 2100A AMT; IHCP-6.8 pp.18–19',
    },
    // HCA and Indiana don't send HLH; WAHBE sends it for every member.
    {
      segment: 'HLH',
      max: 1,
      source: 'pyx12 2100A HLH; WAHBE-2025 p.34',
    },
    // HCA doesn't send LUI; WAHBE sends one for writing and one for speaking,
    // and Indiana sends its own language codes. pyx12 sets no limit (>1).
    {
      segment: 'LUI',
      source: 'pyx12 2100A LUI; WAHBE-2025 pp.34–35; IHCP-6.8 p.19',
    },
  ],
};

/**
 * Loop 2100B: what the member was known as before a correction, sent after
 * a 2100A whose NM101 is `74`. DMG only when the birth date or gender
 * changed.
 */
const incorrectMember2100B: LoopSpec = {
  loop: '2100B',
  max: 1,
  source: 'HCA-4.12 #150–165; pyx12 2100B',
  content: [
    {
      segment: 'NM1',
      qualifier: { position: 1, values: ['70'] },
      source: 'HCA-4.12 #150–165',
    },
    {
      segment: 'DMG',
      max: 1,
      elements: dmgElements,
      source: 'HCA-4.12 #150–165',
    },
  ],
};

/**
 * Loop 2100C: the mailing address, sent only when it differs from the
 * residence address in 2100A. NM1*31 carries no name.
 */
const mailingAddress2100C: LoopSpec = {
  loop: '2100C',
  max: 1,
  source: 'HCA-4.12 #167–178; pyx12 2100C',
  content: [
    {
      segment: 'NM1',
      qualifier: { position: 1, values: ['31'] },
      source: 'HCA-4.12 #167–178',
    },
    { segment: 'N3', max: 1, source: 'HCA-4.12 #167–178' },
    { segment: 'N4', max: 1, source: 'HCA-4.12 #167–178' },
  ],
};

/**
 * Loop 2200: one disability, sent on a member with INS10 `Y`. DSB02 stays
 * blank; DTP*360 and DTP*361 give its first and last day.
 */
const disability2200: LoopSpec = {
  loop: '2200',
  source: 'HCA-4.12 #180–187; pyx12 2200',
  content: [
    { segment: 'DSB', source: 'HCA-4.12 #181–182' },
    {
      segment: 'DTP',
      max: 2,
      elements: dtpElements,
      source: 'HCA-4.12 #185; pyx12 2200 DTP',
    },
  ],
};

// HCA sends REF*17 on a subscriber's dental coverage.
/**
 * Loop 2300: one coverage, its HD, its dates and its references, such as
 * REF*17.
 */
const healthCoverage2300: LoopSpec = {
  loop: '2300',
  max: 99,
  source: 'HCA-4.12 #190–210; pyx12 2300',
  content: [
    {
      segment: 'HD',
      elements: [coded(3, insuranceLineCodes, 'insurance line code')],
      source: 'HCA-4.12 #190–194',
    },
    {
      segment: 'DTP',
      max: 6,
      elements: dtpElements,
      source: 'HCA-4.12 #197–202; pyx12 2300 DTP',
    },
    // HCA and WAHBE don't send AMT here; Indiana sends it for HIP Potential
    // Plus, and Idaho lists it with its own codes.
    {
      segment: 'AMT',
      max: 9,
      source: 'pyx12 2300 AMT; IHCP-6.8 p.37; BCI-1.3 p.18',
    },
    { segment: 'REF', max: 14, source: 'HCA-4.12 #207–210; pyx12 2300 REF' },
    provider2310,
    coordination2320,
  ],
};

/**
 * Loop 2750: one reporting category, named by N1*75, with its value in REF
 * or DTP*007.
 */
const reportingCategory2750: LoopSpec = {
  loop: '2750',
  max: 1,
  source: 'HCA-4.12 #212–239; pyx12 2750',
  content: [
    {
      segment: 'N1',
      qualifier: { position: 1, values: ['75'] },
      source: 'HCA-4.12 #212–239',
    },
    { segment: 'REF', max: 1, source: 'HCA-4.12 #212–239' },
    {
      segment: 'DTP',
      max: 1,
      qualifier: { position: 1, values: ['007'] },
      elements: dtpElements,
      source: 'HCA-4.12 #212–239',
    },
  ],
};

/** Loop 2700: one LX, opening one reporting category. */
const reportingCategories2700: LoopSpec = {
  loop: '2700',
  source: 'HCA-4.12 #212–239; pyx12 2700',
  content: [
    { segment: 'LX', source: 'HCA-4.12 #212–239' },
    reportingCategory2750,
  ],
};

/** Loop 2000: one member, what happened to them and their loops. */
const member2000: LoopSpec = {
  loop: '2000',
  source: 'HCA-4.12 #68–78; pyx12 2000',
  content: [
    {
      segment: 'INS',
      elements: [
        coded(3, maintenanceTypeCodes, 'maintenance type code'),
        dated(12, 11, 'death date'),
      ],
      source: 'HCA-4.12 #68–78',
    },
    {
      segment: 'REF',
      max: 1,
      qualifier: { position: 1, values: ['0F'] },
      source: 'HCA-4.12 #81',
    },
    {
      segment: 'REF',
      max: 1,
      qualifier: { position: 1, values: ['1L'] },
      source: 'HCA-4.12 #85–91',
    },
    // Other member identifiers, such as REF*F6, the Medicare claim number.
    { segment: 'REF', max: 13, source: 'HCA-4.12 #94–95; pyx12 2000 REF' },
    // Member dates, such as DTP*286 (retirement) and DTP*338 (Medicare).
    {
      segment: 'DTP',
      max: 24,
      elements: dtpElements,
      source: 'HCA-4.12 #110; pyx12 2000 DTP',
    },
    memberName2100A,
    incorrectMember2100B,
    mailingAddress2100C,
    employer2100D,
    ...memberParties2100,
    disability2200,
    healthCoverage2300,
    // LS*2700 and LE*2700 wrap the reporting categories. pyx12 puts them in
    // a loop of their own, LS_LOOP, which the guide doesn't name; here they
    // sit in loop 2000, so LE closes 2700 and nothing in it may follow.
    {
      segment: 'LS',
      max: 1,
      qualifier: { position: 1, values: ['2700'] },
      source: 'HCA-4.12 #212–239; pyx12 LS_LOOP LS',
    },
    reportingCategories2700,
    {
      segment: 'LE',
      max: 1,
      qualifier: { position: 1, values: ['2700'] },
      source: 'HCA-4.12 #212–239; pyx12 LS_LOOP LE',
    },
  ],
};

const header: readonly (SegmentUse | LoopSpec)[] = [
  {
    segment: 'BGN',
    max: 1,
    elements: [
      { position: 3, type: 'DT', description: 'transaction set creation date' },
      coded(8, actionCodes, 'action code'),
    ],
    source: 'HCA-4.12 #41; pyx12 HEADER BGN',
  },
  {
    segment: 'REF',
    max: 1,
    qualifier: { position: 1, values: ['38'] },
    source: 'HCA-4.12 #43–45',
  },
  // The file effective date, D8 only. The guide lets it repeat, with no
  // limit. HCA doesn't send it; WAHBE sends 382, and Blue Cross of Idaho
  // 007.
  {
    segment: 'DTP',
    qualifier: {
      position: 1,
      values: ['007', '090', '091', '303', '382', '388'],
    },
    elements: dtpElements,
    source: 'pyx12 HEADER DTP; WAHBE-2025 p.31; BCI-1.3 p.7',
  },
  // Control totals: DT dependents, ET employees, TO total. HCA doesn't send
  // them; Blue Cross of Idaho does, and WAHBE's carriers send DT and TO
  // back in their confirmation files.
  {
    segment: 'QTY',
    max: 3,
    qualifier: { position: 1, values: ['DT', 'ET', 'TO'] },
    source: 'pyx12 HEADER QTY; WAHBE-2025 p.31; BCI-1.3 p.7',
  },
  sponsor1000A,
  payer1000B,
  broker1000C,
];

/**
 * The 834 Benefit Enrollment and Maintenance guide, `005010X220A1`: what
 * sits between ST and SE. Pass it to `x12-core`'s `matchLoops` to get the
 * loop tree of a transaction set.
 */
export const benefitEnrollmentSpec: TransactionSetSpec = {
  transactionSet: '834',
  implementation: '005010X220A1',
  content: [...header, member2000],
};
