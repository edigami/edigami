// "Add a subscriber with dependents" (RFC 00002, decision 8): an employee
// enrolls with a spouse and two children, all on family coverage, in a
// changes-only file (BGN08 = 2).
//
// Names, SSNs, the address and birth dates are seeded defaults (identity.ts):
// TEST-marked names, 900-999 SSNs, a WA address the dependents share, and
// children at least 16 years younger than the subscriber. Line and plan come
// from the receiver, so the scenario is carrier-neutral (G3).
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

// Family coverage (FAM) from the first of next month. HD05 is the family's
// composition, so every member carries the same level
// (`household-shares-coverage-level`).
const family = {
  maintenanceType: '021',
  coverageLevel: 'FAM',
  start: firstOfNextMonth(asOf),
} as const;

/** "Add a subscriber with dependents", sent by `hcaPebb` to `ump`. */
export const addSubscriberWithDependents: Scenario = scenario(
  {
    id: 'add-subscriber-with-dependents',
    description:
      'One employee enrolls with a spouse and two children on family coverage, in a changes-only file.',
    tags: ['addition', 'subscriber', 'dependents', 'changes-only'],
    profiles: { sender: hcaPebb, receiver: ump },
  },
  (b) =>
    b
      .file({ asOf, time: '0930', reference: 'EDIGAMI-0002', action: '2' })
      .addSubscriber(addition, (m) => m.addCoverage(family))
      .addDependent({ ...addition, relationship: '01' }, (m) =>
        m.addCoverage(family),
      )
      .addDependent({ ...addition, relationship: '19' }, (m) =>
        m.addCoverage(family),
      )
      // A young child's SSN is often not on file yet: no NM108-109.
      .addDependent({ ...addition, relationship: '19', ssn: null }, (m) =>
        m.addCoverage(family),
      ),
);
