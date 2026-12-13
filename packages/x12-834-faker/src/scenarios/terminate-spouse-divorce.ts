// Divorce (plan step 10): an enrolled employee's spouse leaves their health
// coverage after a divorce, at the end of the month, in a changes-only file
// (BGN08 = 2). The employee and their child stay covered.
//
// The spouse is a termination (INS03 `024`, HCA-4.12 #70) for divorce (INS04
// `01`, HCA-4.12 #71: "01=Divorce"), with INS05 `A` as on all records
// (HCA-4.12 #72). #71 also says a termination is involuntary (`03`) or
// voluntary (`14`); the rule `termination-reason` reads divorce as a third
// reason, for a spouse only. The spouse's coverage is terminated too (HD01
// `024`, HCA-4.12 #190) and keeps its original start with the last day of
// coverage added (DTP*348 and DTP*349, HCA-4.12 #197).
//
// The employee and the child are sent as changes (INS03 `001`, INS04 `XN`),
// because the family's coverage level moves from family to employee and
// children: HD01 `001`, HD05 `ECH` (HCA-4.12 #70, #190, #194). HD05 is the
// family's composition, so the spouse's ended coverage carries `ECH` as well,
// as in `terminate-dependent`.
//
// Names, SSNs, the address and the adults' birth dates are seeded defaults
// (identity.ts). The child's birth date is pinned before the coverage start,
// since a seeded child could be born after it (rule `born-by-coverage-start`).
// Line and plan come from the receiver, so the scenario is carrier-neutral
// (G3).
import { plainDate } from '../dates.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { ump } from '../profiles/ump.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 10);
const enrolled = plainDate(2026, 1, 1);
const childBorn = plainDate(2025, 11, 20);

// Change (001), notification only (XN), active: a member who stays, enrolled
// since the start of the year, now at ECH.
const stays = {
  maintenanceType: '001',
  maintenanceReason: 'XN',
  benefitStatus: 'A',
} as const;
const staysCovered = {
  maintenanceType: '001',
  coverageLevel: 'ECH',
  start: enrolled,
} as const;

/** Divorce, sent by `hcaPebb` to `ump`. */
export const terminateSpouseDivorce: Scenario = scenario(
  {
    id: 'terminate-spouse-divorce',
    description:
      "An enrolled employee's spouse leaves their health coverage after a divorce, on the last day of the month, in a changes-only file; the employee and their child stay covered.",
    tags: ['termination', 'change', 'dependents', 'changes-only'],
    profiles: { sender: hcaPebb, receiver: ump },
  },
  (b) =>
    b
      .file({ asOf, time: '0930', reference: 'EDIGAMI-0013', action: '2' })
      .addSubscriber(stays, (m) => m.addCoverage(staysCovered))
      // Termination (024), divorce (01), active: the spouse, covered since
      // the start of the year, through the end of December.
      .addDependent(
        {
          maintenanceType: '024',
          maintenanceReason: '01',
          benefitStatus: 'A',
          relationship: '01',
        },
        (m) =>
          m.addCoverage({
            maintenanceType: '024',
            coverageLevel: 'ECH',
            start: enrolled,
            end: plainDate(2026, 12, 31),
          }),
      )
      .addDependent(
        {
          ...stays,
          relationship: '19',
          demographics: { birthDate: childBorn },
        },
        (m) => m.addCoverage(staysCovered),
      ),
);
