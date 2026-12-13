// The "add a subscriber alone" model, written out by hand in step 8, before
// the builder existed. Tests use it as an oracle that doesn't go through the
// builder: renderer tests start from it, and the scenario must build exactly
// this. Not exported from the package.
import { firstOfNextMonth, parseCcyymmdd, plainDate } from './dates.ts';
import type { Enrollment834 } from './model.ts';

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

/**
 * The same model as UMP's file sends it since plan step 18a: with UMP's
 * REF*38 master policy number. The scenario builds this one.
 */
export const addSubscriberAloneUmpModel: Enrollment834 = {
  ...addSubscriberAloneModel,
  header: {
    ...addSubscriberAloneModel.header,
    policyNumber: 'EDIGAMI-UMP-POLICY',
  },
};
