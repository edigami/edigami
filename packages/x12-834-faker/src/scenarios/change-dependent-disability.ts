// Disability (plan step 12): an enrolled employee's child turns 26 this month
// and stays covered because of a permanent disability, in a changes-only file
// (BGN08 = 2).
//
// The child is a change (INS03 `001`, HCA-4.12 #70) for reason `21`, which
// X12 names "Disability"; HCA-4.12 #71 lists its reason codes through a
// reference table, so the code is inferred. INS10 `Y` marks the child as
// disabled (HCA-4.12 #76, whose note says the qualifying reason for a
// dependent is considered). Loop 2200 carries the disability: DSB01 `3`
// permanent, with DSB02 blank (HCA-4.12 #180–182), and the date it began in
// DTP*360 (#184–187). A permanent disability has no DTP*361 end date; the
// rule `disability-on-a-disabled-member` keeps loop 2200 and reason `21` on a
// member with INS10 `Y`. INS05 is `A` as on all records (HCA-4.12 #72).
//
// The employee is sent as a change (INS03 `001`, INS04 `XN`) with the child,
// as in `terminate-spouse-death`. Neither coverage changes: both keep HD01
// `001`, HD05 `ECH` (employee and children) and their start at the beginning
// of the year (HCA-4.12 #190, #194, #197).
//
// Both birth dates are given, so the child is 26 on December 20 and the
// employee is old enough to be the parent; names, SSNs and the address are
// seeded defaults (identity.ts). Line and plan come from the receiver, so the
// scenario is carrier-neutral (G3).
import { plainDate } from '../dates.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { ump } from '../profiles/ump.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 11);
const enrolled = plainDate(2026, 1, 1);

/** Disability, sent by `hcaPebb` to `ump`. */
export const changeDependentDisability: Scenario = scenario(
  {
    id: 'change-dependent-disability',
    description:
      "An enrolled employee's child turns 26 and stays covered because of a permanent disability, in a changes-only file.",
    tags: ['change', 'dependents', 'disability', 'changes-only'],
    profiles: { sender: hcaPebb, receiver: ump },
  },
  (b) =>
    b
      .file({ asOf, time: '1030', reference: 'EDIGAMI-0015', action: '2' })
      // Change (001), notification only (XN), active: the employee, enrolled
      // since the start of the year with their child.
      .addSubscriber(
        {
          maintenanceType: '001',
          maintenanceReason: 'XN',
          benefitStatus: 'A',
          demographics: { birthDate: plainDate(1972, 5, 14) },
        },
        (m) =>
          m.addCoverage({
            maintenanceType: '001',
            coverageLevel: 'ECH',
            start: enrolled,
          }),
      )
      // Change (001), disability (21), active: the child, disabled since
      // March 2018 and 26 on December 20.
      .addDependent(
        {
          maintenanceType: '001',
          maintenanceReason: '21',
          benefitStatus: 'A',
          relationship: '19',
          disabled: true,
          demographics: { birthDate: plainDate(2000, 12, 20) },
          disabilities: [{ type: '3', start: plainDate(2018, 3, 1) }],
        },
        (m) =>
          m.addCoverage({
            maintenanceType: '001',
            coverageLevel: 'ECH',
            start: enrolled,
          }),
      ),
);
