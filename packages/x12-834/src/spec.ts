// The transaction set spec for `005010X220A1` (RFC 00003, decision 4): the
// loops and segments the 834 guide defines, written by hand in advance.
//
// Each entry's `source` says where it comes from. `HCA-4.12 #N` is row N of
// the SORT column of the HCA PEBB/SEBB 834 companion guide v4.12, as the
// faker cites it. `pyx12` is pyx12's `834.5010.X220.A1.xml` map, read as a
// reference only, for structure the companion guide doesn't show: which loop
// a segment sits in and how often it may repeat.
//
// The spec grows with the plan's steps: for now it holds the header, 1000A,
// 1000B, and in loop 2000 the loops 2100A, 2100B, 2100C, 2200 and 2300.
import type {
  LoopSpec,
  SegmentUse,
  TransactionSetSpec,
} from '@edigami/x12-core';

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
 * Loop 2100A: the member's name, residence address and demographics. NM101
 * is `IL`, or `74` (corrected insured) when loop 2100B follows.
 */
const memberName2100A: LoopSpec = {
  loop: '2100A',
  max: 1,
  source: 'pyx12 2100A',
  content: [
    {
      segment: 'NM1',
      qualifier: { position: 1, values: ['IL', '74'] },
      source: 'pyx12 2100A NM1',
    },
    { segment: 'N3', max: 1, source: 'HCA-4.12 #132–142' },
    { segment: 'N4', max: 1, source: 'HCA-4.12 #132–142' },
    { segment: 'DMG', max: 1, source: 'pyx12 2100A DMG' },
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
    { segment: 'DMG', max: 1, source: 'HCA-4.12 #150–165' },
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
    { segment: 'DTP', max: 2, source: 'HCA-4.12 #185; pyx12 2200 DTP' },
  ],
};

/** Loop 2300: one coverage, its HD and its dates. */
const healthCoverage2300: LoopSpec = {
  loop: '2300',
  max: 99,
  source: 'HCA-4.12 #190–202; pyx12 2300',
  content: [
    { segment: 'HD', source: 'HCA-4.12 #190–194' },
    { segment: 'DTP', max: 6, source: 'HCA-4.12 #197–202; pyx12 2300 DTP' },
  ],
};

/** Loop 2000: one member, what happened to them and their loops. */
const member2000: LoopSpec = {
  loop: '2000',
  source: 'HCA-4.12 #68–78; pyx12 2000',
  content: [
    { segment: 'INS', source: 'HCA-4.12 #68–78' },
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
    memberName2100A,
    incorrectMember2100B,
    mailingAddress2100C,
    disability2200,
    healthCoverage2300,
  ],
};

const header: readonly (SegmentUse | LoopSpec)[] = [
  { segment: 'BGN', max: 1, source: 'HCA-4.12 #41; pyx12 HEADER BGN' },
  {
    segment: 'REF',
    max: 1,
    qualifier: { position: 1, values: ['38'] },
    source: 'HCA-4.12 #43–45',
  },
  sponsor1000A,
  payer1000B,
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
