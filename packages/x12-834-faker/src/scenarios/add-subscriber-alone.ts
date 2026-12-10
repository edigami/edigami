// "Add a subscriber alone" (RFC 00002, decision 8): one employee enrolls in a
// health plan with no dependents, in a changes-only file (BGN08 = 2).
//
// The model is written out in full because the builder doesn't exist yet.
// When it does, this file becomes a registered scenario, and the fixture it
// writes must stay byte-identical. Every value is synthetic, written for
// edigami: placeholder IDs, a TEST-marked name, an SSN from the 900-999 area,
// a fake street.
import { firstOfNextMonth, parseCcyymmdd, plainDate } from '../dates.ts';
import type { Fixture } from '../fixture.ts';
import type { Enrollment834 } from '../model.ts';
import { render834 } from '../render.ts';
import { defaultDelimiters, linePerSegment } from '../segment.ts';
import { serialize } from '../serialize.ts';

const asOf = plainDate(2026, 12, 10);
const ssn = '900010001';

/** The model for "add a subscriber alone". */
export const addSubscriberAloneModel: Enrollment834 = {
  asOf,
  time: '0930',
  interchange: {
    senderQualifier: 'ZZ',
    senderId: 'EDIGAMI-HCA',
    receiverQualifier: 'ZZ',
    receiverId: 'EDIGAMI-UMP',
    usage: 'T',
    groupSenderCode: 'EDIGAMI-HCA',
    groupReceiverCode: 'EDIGAMI-UMP',
  },
  header: { purpose: '00', reference: 'EDIGAMI-0001', action: '2' },
  sponsor: {
    name: 'EDIGAMI TEST SPONSOR',
    idQualifier: 'FI',
    id: 'EDIGAMI-HCA',
  },
  payer: { name: 'EDIGAMI TEST PAYER', idQualifier: 'FI', id: 'EDIGAMI-UMP' },
  members: [
    {
      // Subscriber, self, addition (021), initial enrollment (28), active,
      // full-time.
      subscriber: true,
      relationship: '18',
      maintenanceType: '021',
      maintenanceReason: '28',
      benefitStatus: 'A',
      employmentStatus: 'FT',
      subscriberId: ssn,
      groupNumber: 'EDIGAMI-GROUP-1',
      name: { last: 'TESTNAME', first: 'TESTALPHA' },
      ssn,
      address: {
        lines: ['100 TEST ST'],
        city: 'OLYMPIA',
        state: 'WA',
        zip: '98501',
      },
      demographics: { birthDate: parseCcyymmdd('19800115'), gender: 'F' },
      // Health, employee only, starting the first of next month.
      coverages: [
        {
          maintenanceType: '021',
          insuranceLine: 'HLT',
          plan: 'EDIGAMI-UMP-CLASSIC',
          coverageLevel: 'EMP',
          start: firstOfNextMonth(asOf),
        },
      ],
    },
  ],
};

/** The fixture file for "add a subscriber alone". */
export function addSubscriberAlone(): Fixture {
  return {
    path: 'fixtures/x12/834/005010X220A1/valid/add-subscriber-alone.x12',
    content: serialize(
      render834(addSubscriberAloneModel),
      defaultDelimiters,
      linePerSegment,
    ),
  };
}
