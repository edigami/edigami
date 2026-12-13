// "Add a subscriber with a domestic partner and a foster child" (RFC 00002,
// decision 8): an employee enrolls with a domestic partner and a foster
// child, all on family coverage, in a changes-only file (BGN08 = 2).
//
// It is `add-subscriber-with-dependents` with the two other dependent
// relationships the guide lists: INS02 `53` (domestic partner) and `10`
// (foster child, HCA-4.12 #69). The guide sends them like a spouse and a
// child, with no other fields of their own. Everyone is an addition (INS03
// `021`) for initial enrollment (INS04 `28`).
//
// Names, SSNs, the address and birth dates are seeded defaults (identity.ts):
// the partner is an adult, and the foster child at least 16 years younger
// than the subscriber, as a child is. Line and plan come from the receiver,
// so the scenario is carrier-neutral (G3).
import { firstOfNextMonth, plainDate } from '../dates.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { ump } from '../profiles/ump.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 10);

// Addition (021), initial enrollment (28), active: the same for everyone.
const addition = {
  maintenanceType: '021',
  maintenanceReason: '28',
  benefitStatus: 'A',
} as const;

// Family coverage (FAM) from the first of next month, for every member
// (`household-shares-coverage-level`).
const family = {
  maintenanceType: '021',
  coverageLevel: 'FAM',
  start: firstOfNextMonth(asOf),
} as const;

/**
 * "Add a subscriber with a domestic partner and a foster child", sent by
 * `hcaPebb` to `ump`.
 */
export const addSubscriberWithPartnerAndFosterChild: Scenario = scenario(
  {
    id: 'add-subscriber-with-partner-and-foster-child',
    description:
      'One employee enrolls with a domestic partner and a foster child on family coverage, in a changes-only file.',
    tags: ['addition', 'subscriber', 'dependents', 'changes-only'],
    profiles: { sender: hcaPebb, receiver: ump },
  },
  (b) =>
    b
      .file({ asOf, time: '0930', reference: 'EDIGAMI-0012', action: '2' })
      .addSubscriber(addition, (m) => m.addCoverage(family))
      .addDependent({ ...addition, relationship: '53' }, (m) =>
        m.addCoverage(family),
      )
      .addDependent({ ...addition, relationship: '10' }, (m) =>
        m.addCoverage(family),
      ),
);
