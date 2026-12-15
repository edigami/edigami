// The transaction set spec for `005010X220A1` (RFC 00003, decision 4): the
// loops and segments the 834 guide defines, written by hand in advance.
//
// Each entry's `source` says where it comes from. `HCA-4.12 #N` is row N of
// the SORT column of the HCA PEBB/SEBB 834 companion guide v4.12, as the
// faker cites it. `pyx12` is pyx12's `834.5010.X220.A1.xml` map, read as a
// reference only, for structure the companion guide doesn't show: which loop
// a segment sits in and how often it may repeat.
//
// The spec grows with the plan's steps: for now it holds the loops the
// `add-subscriber-alone` fixture uses.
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
