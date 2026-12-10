// "Terminate only a dependent" (RFC 00002, decision 8): an enrolled employee
// takes their spouse off their health coverage at the end of the month, in a
// changes-only file (BGN08 = 2). The employee stays covered.
//
// The spouse is a termination (INS03 `024`, HCA-4.12 #70), voluntary (INS04
// `14`, HCA-4.12 #71), with INS05 `A` as on all records (HCA-4.12 #72). The
// spouse's coverage is terminated too (HD01 `024`, HCA-4.12 #190) and keeps
// its original start with the last day of coverage added (DTP*348 and
// DTP*349, HCA-4.12 #197: "Change file uses both").
//
// The subscriber is sent too, as a change (INS03 `001`, INS04 `XN`), because
// the family's coverage level moves from employee and spouse to employee
// only: HD01 `001`, HD05 `EMP` (HCA-4.12 #70, #190, #194). HD05 is the
// family's composition, so the spouse's ended coverage carries `EMP` as well.
// This is the reverse of `add-dependent-to-subscriber`.
//
// Names, SSNs, the address and birth dates are seeded defaults (identity.ts),
// so the employee is the same person as in `change-subscriber-name`. Line and
// plan come from the receiver, so the scenario is carrier-neutral (G3).
import { plainDate } from '../dates.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { ump } from '../profiles/ump.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 10);
const enrolled = plainDate(2026, 1, 1);

/** "Terminate only a dependent", sent by `hcaPebb` to `ump`. */
export const terminateDependent: Scenario = scenario(
  {
    id: 'terminate-dependent',
    description:
      "An enrolled employee's spouse leaves their health coverage, voluntarily, on the last day of the month, in a changes-only file; the employee stays covered.",
    tags: ['termination', 'change', 'dependents', 'changes-only'],
    profiles: { sender: hcaPebb, receiver: ump },
  },
  (b) =>
    b
      .file({ asOf, time: '0930', reference: 'EDIGAMI-0006', action: '2' })
      // Change (001), notification only (XN), active: the employee's
      // coverage, enrolled since the start of the year, now at EMP.
      .addSubscriber(
        { maintenanceType: '001', maintenanceReason: 'XN', benefitStatus: 'A' },
        (m) =>
          m.addCoverage({
            maintenanceType: '001',
            coverageLevel: 'EMP',
            start: enrolled,
          }),
      )
      // Termination (024), voluntary (14), active: the spouse, covered since
      // the start of the year, through the end of December.
      .addDependent(
        {
          maintenanceType: '024',
          maintenanceReason: '14',
          benefitStatus: 'A',
          relationship: '01',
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
