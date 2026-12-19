// Apex's first scenario (cross-validation plan, step 23b): one employee of a
// group enrolls in a dental plan with Apex Health Solutions, in a
// changes-only file (BGN08 = 2, APEX-1.1 p.8). The employee has other dental
// insurance through a spouse's employer, which the file sends in loop 2320:
// COB with the employee's policy number there, DTP*344 for when it began,
// and the other insurer's name in loop 2330 (APEX-1.1 p.12). The employee's
// employer goes in loop 2100D: its name in NM1*36 and its phone in PER*EP
// (APEX-1.1 p.11). The employer is the group itself, so its name is the
// base profile's placeholder sponsor name.
//
// Apex's codes:
// - HD03 `DEN`, one of the four Apex uses (APEX-1.1 p.11).
// - DTP*348, the benefit begin date (APEX-1.1 p.11).
// - COB01 `S`: Apex doesn't say which COB01 it wants, but it processes
//   every contract holder as Apex being primary (APEX-1.1 p.18), so the
//   other insurer is secondary.
// - COB03 `1`, coordination of benefits: Apex doesn't say either.
// - NM101 `IN`, an insurer, with NM102 `2` (APEX-1.1 p.12).
// - PER03 `TE`, the one number Apex lists for the employer (APEX-1.1 p.11).
//
// The guide leaves INS03–INS04 and HD05 to the implementation guide, so
// these are the plain ones: an addition (021) for initial enrollment (28),
// and employee only (EMP).
//
// Every value is synthetic: placeholder IDs from the profiles and for the
// other policy, TEST-marked names, an SSN from the 900-999 area, a fake
// street and a 555-0100 to 555-0199 phone number (identity.ts).
import { firstOfNextMonth, parseCcyymmdd, plainDate } from '../dates.ts';
import { apex } from '../profiles/apex.ts';
import { apexGroup } from '../profiles/apex-group.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 18);
const ssn = '900010025';

/** An employee with other dental insurance, from `apexGroup` to `apex`. */
export const apexAddSubscriber: Scenario = scenario(
  {
    id: 'apex-add-subscriber',
    description:
      "One employee enrolls in a dental plan, with their employer (loop 2100D) and other dental insurance through a spouse's employer (COB, loops 2320 and 2330), in a changes-only file.",
    tags: [
      'addition',
      'subscriber',
      'dental',
      'employer',
      'other-insurance',
      'changes-only',
    ],
    profiles: { sender: apexGroup, receiver: apex },
  },
  (b) =>
    b
      .file({ asOf, time: '0800', reference: 'EDIGAMI-0025', action: '2' })
      // Addition (021), initial enrollment (28), active.
      .addSubscriber(
        {
          maintenanceType: '021',
          maintenanceReason: '28',
          benefitStatus: 'A',
          subscriberId: ssn,
          name: { last: 'TESTCEDAR', first: 'TESTMORGAN' },
          ssn,
          address: {
            lines: ['740 TESTOAK AVE'],
            city: 'TESTVILLE',
            state: 'MO',
            zip: '63101',
          },
          demographics: { birthDate: parseCcyymmdd('19880614'), gender: 'F' },
          employer: { name: 'EDIGAMI TEST SPONSOR', phone: '3145550163' },
        },
        // Employee only, from the first of next month, on Apex's one plan,
        // with the spouse's employer's dental plan as secondary.
        (m) =>
          m.addCoverage({
            maintenanceType: '021',
            coverageLevel: 'EMP',
            start: firstOfNextMonth(asOf),
            otherInsurance: [
              {
                payerSequence: 'S',
                policyNumber: 'EDIGAMI-OTHER-POLICY',
                coordination: '1',
                start: plainDate(2025, 1, 1),
                insurer: { entity: 'IN', name: 'EDIGAMI TEST OTHER INSURER' },
              },
            ],
          }),
      ),
);
