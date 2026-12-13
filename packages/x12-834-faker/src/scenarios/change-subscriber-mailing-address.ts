// "Change a subscriber's mailing address" (mailing address, employer-carriers
// plan step 8): an enrolled employee starts getting their mail at a PO box,
// in a changes-only file (BGN08 = 2). Where they live doesn't change, and
// neither does their coverage.
//
// The mailing address goes in loop 2100C (NM1*31, N3, N4, HCA-4.12
// #167–178), after the residence address in 2100A (#132–142). The guide marks
// 2100C situational; it is sent only when mail goes somewhere other than the
// residence, which the rule `mailing-address-differs-from-residence` checks.
//
// The change rides on INS03 `001` and HD01 `001` (HCA-4.12 #70, #190). INS04
// is `XN`, notification only, as in `change-subscriber-name`: the guide's
// INS04 list (#71) has no code for a demographic change.
//
// The PO box is made up; the city and ZIP code are real (wa-places.ts). The
// name, SSN, residence address and birth date are seeded defaults
// (identity.ts), and the residence is always a `TEST` street, so the two
// addresses differ for every seed. Line and plan come from the receiver, so
// the scenario is carrier-neutral (G3).
import { plainDate } from '../dates.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { ump } from '../profiles/ump.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 10);

/** "Change a subscriber's mailing address", sent by `hcaPebb` to `ump`. */
export const changeSubscriberMailingAddress: Scenario = scenario(
  {
    id: 'change-subscriber-mailing-address',
    description:
      'An enrolled employee starts getting their mail at a PO box; the file sends it in loop 2100C, next to the unchanged residence address, in a changes-only file.',
    tags: ['change', 'demographics', 'mailing-address', 'changes-only'],
    profiles: { sender: hcaPebb, receiver: ump },
  },
  (b) =>
    b
      .file({ asOf, time: '0930', reference: 'EDIGAMI-0011', action: '2' })
      // Change (001), notification only (XN), active.
      .addSubscriber(
        {
          maintenanceType: '001',
          maintenanceReason: 'XN',
          benefitStatus: 'A',
          mailingAddress: {
            lines: ['PO BOX 4821'],
            city: 'OLYMPIA',
            state: 'WA',
            zip: '98501',
          },
        },
        // The coverage the subscriber already has, unchanged: employee only,
        // since the start of the year.
        (m) =>
          m.addCoverage({
            maintenanceType: '001',
            coverageLevel: 'EMP',
            start: plainDate(2026, 1, 1),
          }),
      ),
);
