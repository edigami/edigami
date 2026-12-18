// Idaho's first scenario (cross-validation plan, step 10b): one employee of
// a group enrolls in a health plan with Blue Cross of Idaho, in a
// changes-only file (BGN08 = 2). The group enrolled through a broker
// agency, which the file names in loop 1000C with its federal tax ID, and
// BCI gave the agency two account numbers, which the file sends in loop
// 1100C, ACT01 and ACT06 (BCI-1.3 p.9).
//
// BCI's codes:
// - INS03 `021` (add) with INS04 `XN`, the maintenance reason the guide
//   lists (BCI-1.3 p.10).
// - INS08 `FT`, from the sender profile (BCI-1.3 p.10).
// - HD05 `EMP`, employee only (BCI-1.3 p.16).
// - DTP*348, the benefit begin date (BCI-1.3 p.17).
//
// Every value is synthetic: placeholder IDs from the profiles and for the
// broker and its accounts, TEST-marked names, an SSN from the 900-999 area
// and a fake street (identity.ts).
import { firstOfNextMonth, parseCcyymmdd, plainDate } from '../dates.ts';
import { bci } from '../profiles/bci.ts';
import { bciGroup } from '../profiles/bci-group.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 18);
const ssn = '900010024';

/** An employee enrolled through a broker with accounts, from `bciGroup` to `bci`. */
export const bciAddSubscriber: Scenario = scenario(
  {
    id: 'bci-add-subscriber',
    description:
      "One employee enrolls in a health plan through a broker agency (loop 1000C), with the broker's two account numbers (ACT, loop 1100C), in a changes-only file.",
    tags: ['addition', 'subscriber', 'health', 'broker', 'changes-only'],
    profiles: { sender: bciGroup, receiver: bci },
  },
  (b) =>
    b
      .file({ asOf, time: '0800', reference: 'EDIGAMI-0024', action: '2' })
      // The agency by its federal tax ID, with the account numbers BCI gave
      // it.
      .addBroker({
        name: 'EDIGAMI TEST BROKERAGE',
        idQualifier: 'FI',
        id: 'EDIGAMI-BROKER-AGENCY',
        account: {
          number: 'EDIGAMI-BROKER-ACCOUNT-1',
          secondNumber: 'EDIGAMI-BROKER-ACCOUNT-2',
        },
      })
      // Addition (021), XN, active.
      .addSubscriber(
        {
          maintenanceType: '021',
          maintenanceReason: 'XN',
          benefitStatus: 'A',
          subscriberId: ssn,
          name: { last: 'TESTBIRCH', first: 'TESTRILEY' },
          ssn,
          address: {
            lines: ['520 TESTPINE ST'],
            city: 'BOISE',
            state: 'ID',
            zip: '83702',
          },
          demographics: { birthDate: parseCcyymmdd('19850320'), gender: 'M' },
        },
        // Employee only, from the first of next month, on BCI's one plan.
        (m) =>
          m.addCoverage({
            maintenanceType: '021',
            coverageLevel: 'EMP',
            start: firstOfNextMonth(asOf),
          }),
      ),
);
