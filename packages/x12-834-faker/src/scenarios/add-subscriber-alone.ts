// "Add a subscriber alone" (RFC 00002, decision 8): one employee enrolls in a
// health plan with no dependents, in a changes-only file (BGN08 = 2).
//
// The segments are hard-coded because the domain model and builder don't
// exist yet. When they do, this file becomes a registered scenario, and the
// fixture it writes must stay byte-identical. Every value is synthetic,
// written for edigami: placeholder IDs, a TEST-marked name, an SSN from the
// 900-999 area, a fake street.
import { firstOfNextMonth, formatCcyymmdd, plainDate } from '../dates.ts';
import { renderEnvelope } from '../envelope.ts';
import type { Fixture } from '../fixture.ts';
import { defaultDelimiters, linePerSegment, type Segment } from '../segment.ts';
import { serialize } from '../serialize.ts';

const asOf = plainDate(2026, 12, 10);
const time = '0930';
const coverageStart = formatCcyymmdd(firstOfNextMonth(asOf));
const ssn = '900010001';

const body: readonly Segment[] = [
  // BGN01 00 original, BGN02 reference, BGN03/04 from asOf, BGN08 2 changes.
  {
    id: 'BGN',
    elements: [
      '00',
      'EDIGAMI-0001',
      formatCcyymmdd(asOf),
      time,
      '',
      '',
      '',
      '2',
    ],
  },
  // 1000A sponsor and 1000B payer.
  { id: 'N1', elements: ['P5', 'EDIGAMI TEST SPONSOR', 'FI', 'EDIGAMI-HCA'] },
  { id: 'N1', elements: ['IN', 'EDIGAMI TEST PAYER', 'FI', 'EDIGAMI-UMP'] },
  // 2000: subscriber (Y), self (18), addition (021), initial enrollment (28),
  // active (A), full-time (FT).
  { id: 'INS', elements: ['Y', '18', '021', '28', 'A', '', '', 'FT'] },
  { id: 'REF', elements: ['0F', ssn] },
  { id: 'REF', elements: ['1L', 'EDIGAMI-GROUP-1'] },
  // 2100A: the member's name, address and demographics.
  {
    id: 'NM1',
    elements: ['IL', '1', 'TESTNAME', 'TESTALPHA', '', '', '', '34', ssn],
  },
  { id: 'N3', elements: ['100 TEST ST'] },
  { id: 'N4', elements: ['OLYMPIA', 'WA', '98501'] },
  { id: 'DMG', elements: ['D8', '19800115', 'F'] },
  // 2300: health coverage, employee only, starting the first of next month.
  { id: 'HD', elements: ['021', '', 'HLT', 'EDIGAMI-UMP-CLASSIC', 'EMP'] },
  { id: 'DTP', elements: ['348', 'D8', coverageStart] },
];

/** The fixture file for "add a subscriber alone". */
export function addSubscriberAlone(): Fixture {
  const segments = renderEnvelope({
    interchange: {
      senderQualifier: 'ZZ',
      senderId: 'EDIGAMI-HCA',
      receiverQualifier: 'ZZ',
      receiverId: 'EDIGAMI-UMP',
      usage: 'T',
    },
    asOf,
    time,
    groups: [
      {
        functionalId: 'BE',
        senderCode: 'EDIGAMI-HCA',
        receiverCode: 'EDIGAMI-UMP',
        transactionSets: [
          { code: '834', implementation: '005010X220A1', segments: body },
        ],
      },
    ],
    delimiters: defaultDelimiters,
  });
  return {
    path: 'fixtures/x12/834/005010X220A1/valid/add-subscriber-alone.x12',
    content: serialize(segments, defaultDelimiters, linePerSegment),
  };
}
