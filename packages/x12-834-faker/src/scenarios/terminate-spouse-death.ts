// Death (plan step 11): an enrolled employee's spouse dies, and their health
// coverage ends on the last day of that month, in a changes-only file
// (BGN08 = 2). The employee stays covered alone.
//
// The spouse is a termination (INS03 `024`, HCA-4.12 #70) for reason `03`,
// which HCA-4.12 #71 reads as an involuntary termination and X12 names
// "Deceased". The date of death is INS12, with INS11 `D8` (HCA-4.12 #77,
// #78); the rule `death-date-on-a-death` keeps it on a `024`/`03` member and
// between the birth date and the file date. INS05 is `A` as on all records
// (HCA-4.12 #72). The spouse's coverage is terminated too (HD01 `024`,
// HCA-4.12 #190) and keeps its original start with the last day of coverage
// added (DTP*348 and DTP*349, HCA-4.12 #197).
//
// The employee is sent as a change (INS03 `001`, INS04 `XN`), because the
// coverage level moves from employee and spouse to the employee alone:
// HD01 `001`, HD05 `EMP` (HCA-4.12 #70, #190, #194). HD05 is the household's
// composition, so the spouse's ended coverage carries `EMP` as well, as in
// `terminate-dependent`.
//
// Names, SSNs, the address and birth dates are seeded defaults (identity.ts).
// A seeded adult is at least 22 on `asOf`, so is born before the death date.
// Line and plan come from the receiver, so the scenario is carrier-neutral
// (G3).
import { plainDate } from '../dates.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { ump } from '../profiles/ump.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 10);
const enrolled = plainDate(2026, 1, 1);

/** Death, sent by `hcaPebb` to `ump`. */
export const terminateSpouseDeath: Scenario = scenario(
  {
    id: 'terminate-spouse-death',
    description:
      "An enrolled employee's spouse dies, and their health coverage ends on the last day of that month, in a changes-only file; the employee stays covered alone.",
    tags: ['termination', 'change', 'dependents', 'changes-only'],
    profiles: { sender: hcaPebb, receiver: ump },
  },
  (b) =>
    b
      .file({ asOf, time: '1015', reference: 'EDIGAMI-0014', action: '2' })
      // Change (001), notification only (XN), active: the employee, enrolled
      // since the start of the year, now at EMP.
      .addSubscriber(
        { maintenanceType: '001', maintenanceReason: 'XN', benefitStatus: 'A' },
        (m) =>
          m.addCoverage({
            maintenanceType: '001',
            coverageLevel: 'EMP',
            start: enrolled,
          }),
      )
      // Termination (024), death (03), active: the spouse, who died on
      // December 3, covered through the end of December.
      .addDependent(
        {
          maintenanceType: '024',
          maintenanceReason: '03',
          benefitStatus: 'A',
          relationship: '01',
          deathDate: plainDate(2026, 12, 3),
        },
        (m) =>
          m.addCoverage({
            maintenanceType: '024',
            coverageLevel: 'EMP',
            start: enrolled,
            end: plainDate(2026, 12, 31),
          }),
      ),
);
