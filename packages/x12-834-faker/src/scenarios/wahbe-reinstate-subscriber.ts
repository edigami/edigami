// WAHBE's reinstatement (gaps roadmap, step 20): the Exchange takes back a
// termination it sent earlier, so the subscriber's health coverage goes on
// from the day it first started, in a changes-only file (BGN08 = 2).
//
// WAHBE's codes for a reinstatement it starts (WAHBE-2025 pp.21–22, 43):
// - INS03 `025` (reinstate) with INS04 `EC`, member benefit selection, and
//   INS08 `AC`, active, which the `wahbe` profile already sends.
// - HD01 `025` too: the coverage is reinstated, not added.
// - DTP*348, the coverage start, and no DTP*349: of the coverage dates, a
//   reinstatement sends only the start (WAHBE-2025 p.21).
//
// Left out, as in `wahbe-add-subscriber`: the guide's loop 2700 for the
// subscriber, here the `SOURCE APPLICATION` category with `REF*ZZ*DATAFIX`
// (WAHBE-2025 p.43) and the premium amounts (p.44), the header's DTP*382 and
// loop 2000's DTP*356 and DTP*357 (p.21). The faker writes loop 2700 only for
// Medicare Part D, and none of these dates.
//
// Every value is synthetic: placeholder IDs from the profiles, TEST-marked
// names, an SSN from the 900-999 area and a fake street (identity.ts).
import { parseCcyymmdd, plainDate } from '../dates.ts';
import { wahbe } from '../profiles/wahbe.ts';
import { wahbeHealth } from '../profiles/wahbe-health.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 18);
const ssn = '900010026';

/** A subscriber's terminated health coverage reinstated, sent by `wahbe` to `wahbeHealth`. */
export const wahbeReinstateSubscriber: Scenario = scenario(
  {
    id: 'wahbe-reinstate-subscriber',
    description:
      "The Exchange takes back a subscriber's termination: their health coverage is reinstated from the day it first started, in a changes-only file.",
    tags: ['reinstatement', 'subscriber', 'changes-only'],
    profiles: { sender: wahbe, receiver: wahbeHealth },
  },
  (b) =>
    b
      .file({ asOf, time: '1000', reference: 'EDIGAMI-0026', action: '2' })
      // Reinstate (025), member benefit selection (EC), active.
      .addSubscriber(
        {
          maintenanceType: '025',
          maintenanceReason: 'EC',
          benefitStatus: 'A',
          subscriberId: ssn,
          name: { last: 'TESTQUINN', first: 'TESTHAZEL' },
          ssn,
          address: {
            lines: ['418 TESTSPRUCE ST'],
            city: 'TACOMA',
            state: 'WA',
            zip: '98402',
          },
          demographics: { birthDate: parseCcyymmdd('19870921'), gender: 'F' },
        },
        // The coverage started on the first of this month; the termination
        // being taken back would have ended it.
        (m) =>
          m.addCoverage({
            maintenanceType: '025',
            coverageLevel: 'FAM',
            start: plainDate(2026, 12, 1),
          }),
      ),
);
