// "Add a subscriber alone" (RFC 00002, decision 8): one employee enrolls in a
// health plan with no dependents, in a changes-only file (BGN08 = 2).
//
// Every value is synthetic, written for edigami: placeholder IDs from the
// profiles, a TEST-marked name, an SSN from the 900-999 area, a fake street.
import { firstOfNextMonth, parseCcyymmdd, plainDate } from '../dates.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { ump } from '../profiles/ump.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 10);
const ssn = '900010001';

/** "Add a subscriber alone", sent by `hcaPebb` to `ump`. */
export const addSubscriberAlone: Scenario = scenario(
  {
    id: 'add-subscriber-alone',
    description:
      'One employee enrolls in a health plan with no dependents, in a changes-only file.',
    tags: ['addition', 'subscriber', 'changes-only'],
    profiles: {
      sender: hcaPebb,
      receiver: ump,
      // `hcaPebb` says INS08 is `AC` (HCA-4.12 #75). The fixture predates the
      // profiles and has `FT`; pinning it keeps the bytes unchanged through
      // the builder steps. Dropping this changes the fixture on purpose.
      overrides: { employmentStatus: 'FT' },
    },
  },
  (b) =>
    b
      .file({ asOf, time: '0930', reference: 'EDIGAMI-0001', action: '2' })
      // Addition (021), initial enrollment (28), active.
      .addSubscriber(
        {
          maintenanceType: '021',
          maintenanceReason: '28',
          benefitStatus: 'A',
          subscriberId: ssn,
          name: { last: 'TESTNAME', first: 'TESTALPHA' },
          ssn,
          address: {
            lines: ['100 TEST ST'],
            city: 'OLYMPIA',
            state: 'WA',
            zip: '98501',
          },
          demographics: { birthDate: parseCcyymmdd('19800115'), gender: 'F' },
        },
        // Employee only, starting the first of next month. Line and plan come
        // from the receiver (HLT, UMP Classic for `ump`), so the scenario
        // builds for every carrier; the others differ only in the carrier's
        // identity, so only `ump`'s file is committed (G3, combinations.ts).
        (m) =>
          m.addCoverage({
            maintenanceType: '021',
            coverageLevel: 'EMP',
            start: firstOfNextMonth(asOf),
          }),
      ),
);
