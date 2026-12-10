// "Demographic change" (RFC 00002, decision 8): an enrolled subscriber's last
// name changes, in a changes-only file (BGN08 = 2). Nothing about the coverage
// changes.
//
// The change rides on INS03 `001` and HD01 `001` (HCA-4.12 #70, #190). The
// name before the change goes in loop 2100B (NM1*70, HCA-4.12 #150-159), and
// 2100A's NM101 becomes `74`, corrected insured (#151). INS04 is `XN`,
// notification only: the guide's INS04 list (#71) has no code for a
// demographic change.
//
// Names, the SSN, the address and the birth date are seeded defaults
// (identity.ts); the old last name is a generated one that differs from the
// new. Line and plan come from the receiver, so the scenario is
// carrier-neutral (G3).
import { plainDate } from '../dates.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { ump } from '../profiles/ump.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 10);

/** "Change a subscriber's name", sent by `hcaPebb` to `ump`. */
export const changeSubscriberName: Scenario = scenario(
  {
    id: 'change-subscriber-name',
    description:
      "An enrolled employee's last name changes; the file sends the old name in loop 2100B, in a changes-only file.",
    tags: ['change', 'demographics', 'subscriber', 'changes-only'],
    profiles: { sender: hcaPebb, receiver: ump },
  },
  (b) =>
    b
      .file({ asOf, time: '0930', reference: 'EDIGAMI-0003', action: '2' })
      // Change (001), notification only (XN), active. `incorrect: {}` keeps
      // the first and middle name and generates the old last name.
      .addSubscriber(
        {
          maintenanceType: '001',
          maintenanceReason: 'XN',
          benefitStatus: 'A',
          incorrect: {},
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
