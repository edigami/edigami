// "Monthly full audit file" (RFC 00002, decision 8): on the first of the
// month the sender sends everyone currently enrolled, in a full file (BGN08 =
// 4, "Verify (Monthly Full Enrollment file)", HCA-4.12 #41). Four households,
// one for each coverage level the thin slice uses (HCA-4.12 #194):
//
// 1. an employee alone (`EMP`)
// 2. an employee, a spouse and two children (`FAM`)
// 3. an employee and a spouse (`ESP`)
// 4. an employee and a baby born this year (`ECH`)
//
// An audit file uses only INS03 `030`, INS04 `XN` and HD01 `030` (HCA-4.12
// #70, #71, #190; rule `audit-uses-030-xn`). INS05 is `A`, as on all records
// (HCA-4.12 #72). Every coverage is running, so it sends DTP*348 only: the
// guide allows DTP*349 in an audit file only "on subscriber of dep only acct"
// (HCA-4.12 #197), and no household here is one.
//
// Each coverage keeps the date it started. The baby is covered from the birth
// date, later than the employee: HD05 is still the family's (`ECH`), so both
// carry the same level (`household-shares-coverage-level`).
//
// Names, SSNs, addresses and the adults' birth dates are seeded defaults
// (identity.ts). The children's birth dates are pinned, with their parent's
// in household 2, so every seed gives a child born before coverage starts and
// at least 16 years after the parent. Line and plan come from the receiver,
// so the scenario is carrier-neutral (G3).
import { type PlainDate, plainDate } from '../dates.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { ump } from '../profiles/ump.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 1);
const babyBorn = plainDate(2026, 8, 14);

// Audit (030), notification only (XN), active: every member of an audit file.
const audit = {
  maintenanceType: '030',
  maintenanceReason: 'XN',
  benefitStatus: 'A',
} as const;

/** A running coverage at `coverageLevel` since `start`, as an audit sends it. */
const enrolled = (coverageLevel: string, start: PlainDate) =>
  ({ maintenanceType: '030', coverageLevel, start }) as const;

const alone = enrolled('EMP', plainDate(2025, 1, 1));
const family = enrolled('FAM', plainDate(2024, 7, 1));
const couple = enrolled('ESP', plainDate(2026, 1, 1));
const parent = enrolled('ECH', plainDate(2026, 1, 1));
const baby = enrolled('ECH', babyBorn);

/** "Monthly full audit file", sent by `hcaPebb` to `ump`. */
export const monthlyAudit: Scenario = scenario(
  {
    id: 'monthly-audit',
    description:
      'The monthly full file: four households on employee, family, employee-and-spouse and employee-and-children coverage, every member sent as an audit record.',
    tags: ['audit', 'subscriber', 'dependents', 'full-file'],
    profiles: { sender: hcaPebb, receiver: ump },
  },
  (b) =>
    b
      .file({ asOf, time: '0600', reference: 'EDIGAMI-0008', action: '4' })
      // 1. An employee alone.
      .addSubscriber(audit, (m) => m.addCoverage(alone))
      // 2. An employee, a spouse and two children.
      .addSubscriber(
        { ...audit, demographics: { birthDate: plainDate(1981, 5, 22) } },
        (m) => m.addCoverage(family),
      )
      .addDependent({ ...audit, relationship: '01' }, (m) =>
        m.addCoverage(family),
      )
      .addDependent(
        {
          ...audit,
          relationship: '19',
          demographics: { birthDate: plainDate(2012, 3, 9) },
        },
        (m) => m.addCoverage(family),
      )
      .addDependent(
        {
          ...audit,
          relationship: '19',
          demographics: { birthDate: plainDate(2016, 10, 27) },
        },
        (m) => m.addCoverage(family),
      )
      // 3. An employee and a spouse.
      .addSubscriber(audit, (m) => m.addCoverage(couple))
      .addDependent({ ...audit, relationship: '01' }, (m) =>
        m.addCoverage(couple),
      )
      // 4. An employee and a baby, covered from the birth date. A baby's SSN
      // is often not on file yet: no NM108-109.
      .addSubscriber(audit, (m) => m.addCoverage(parent))
      .addDependent(
        {
          ...audit,
          relationship: '19',
          ssn: null,
          demographics: { birthDate: babyBorn },
        },
        (m) => m.addCoverage(baby),
      ),
);
