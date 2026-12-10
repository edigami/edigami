// "Add a dependent to an existing subscriber" (RFC 00002, decision 8): an
// enrolled employee has a baby, and the child joins the employee's health
// coverage, in a changes-only file (BGN08 = 2).
//
// The subscriber is sent too, as a change (INS03 `001`, INS04 `XN`), because
// the family's coverage level moves from employee only to employee and
// children: HD01 `001`, HD05 `ECH` (HCA-4.12 #70, #190, #194). The child is
// an addition (INS03 `021`) for birth (INS04 `02`, HCA-4.12 #71), covered
// from the birth date. A newborn's SSN is often not on file yet, so the child
// has no NM108-109.
//
// The subscriber's DTP*348 stays the coverage's original start: the guide
// has no DTP*303 (maintenance effective date) row, so the file says when the
// new level starts only through the child's DTP*348.
//
// Names, the subscriber's SSN, the address and the subscriber's birth date
// are seeded defaults (identity.ts); the child's birth date is pinned. Line
// and plan come from the receiver, so the scenario is carrier-neutral (G3).
import { plainDate } from '../dates.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { ump } from '../profiles/ump.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 10);
const born = plainDate(2026, 11, 24);

/** "Add a dependent to an existing subscriber", sent by `hcaPebb` to `ump`. */
export const addDependentToSubscriber: Scenario = scenario(
  {
    id: 'add-dependent-to-subscriber',
    description:
      "An enrolled employee's newborn joins their health coverage, which moves from employee only to employee and children, in a changes-only file.",
    tags: ['addition', 'change', 'dependents', 'changes-only'],
    profiles: { sender: hcaPebb, receiver: ump },
  },
  (b) =>
    b
      .file({ asOf, time: '0930', reference: 'EDIGAMI-0004', action: '2' })
      // Change (001), notification only (XN), active: the employee's
      // coverage, enrolled since the start of the year, now at ECH.
      .addSubscriber(
        { maintenanceType: '001', maintenanceReason: 'XN', benefitStatus: 'A' },
        (m) =>
          m.addCoverage({
            maintenanceType: '001',
            coverageLevel: 'ECH',
            start: plainDate(2026, 1, 1),
          }),
      )
      // Addition (021) for birth (02), active, covered from the birth date.
      .addDependent(
        {
          maintenanceType: '021',
          maintenanceReason: '02',
          benefitStatus: 'A',
          relationship: '19',
          ssn: null,
          demographics: { birthDate: born },
        },
        (m) =>
          m.addCoverage({
            maintenanceType: '021',
            coverageLevel: 'ECH',
            start: born,
          }),
      ),
);
