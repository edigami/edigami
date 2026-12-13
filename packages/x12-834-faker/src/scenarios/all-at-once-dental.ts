// Everything at once, dental (plan step 19): all-at-once's dental
// counterpart, a changes-only file (BGN08 = 2) to the Uniform Dental Plan.
// It carries what only a dental file does: the master policy number (REF*38,
// from `udp`) and the HSA/CDHP flag (REF*17), which HCA sends on a
// subscriber's dental coverage only (rule `hsa-flag-on-dental-subscriber`).
//
// The households, in file order:
//
// 1. an employee, a spouse and a child enroll on family coverage; the family
//    is in an HSA/CDHP health plan (REF*17 `Y`);
// 2. an enrolled employee's family isn't (REF*17 `N`);
// 3. a spouse leaves after a divorce (`01`); the employee stays.
//
// The coverages pin HD03 `DEN`, so the health and vision carriers refuse the
// scenario (`refused`, combinations.ts). Names, SSNs and addresses are
// seeded defaults.
import { plainDate } from '../dates.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { udp } from '../profiles/udp.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 15);
const enrolled = plainDate(2026, 1, 1);

// Addition (021), initial enrollment (28), active.
const addition = {
  maintenanceType: '021',
  maintenanceReason: '28',
  benefitStatus: 'A',
} as const;

// Change (001), notification only (XN), active: a member who stays.
const stays = {
  maintenanceType: '001',
  maintenanceReason: 'XN',
  benefitStatus: 'A',
} as const;

// Household 1: family dental coverage from January.
const family = {
  maintenanceType: '021',
  insuranceLine: 'DEN',
  coverageLevel: 'FAM',
  start: plainDate(2027, 1, 1),
} as const;

/** A dental coverage at `coverageLevel`, enrolled since the start of the year. */
const covered = (coverageLevel: string) =>
  ({
    maintenanceType: '001',
    insuranceLine: 'DEN',
    coverageLevel,
    start: enrolled,
  }) as const;

/** Everything at once in a dental file, sent by `hcaPebb` to `udp`. */
export const allAtOnceDental: Scenario = scenario(
  {
    id: 'all-at-once-dental',
    description:
      'Three households in one changes-only dental file: an enrollment and a change carrying the HSA/CDHP flag (REF*17), and a divorce; UDP gets a master policy number (REF*38).',
    tags: [
      'addition',
      'change',
      'termination',
      'dependents',
      'dental',
      'master-policy',
      'changes-only',
    ],
    profiles: { sender: hcaPebb, receiver: udp },
  },
  (b) =>
    b
      .file({ asOf, time: '1230', reference: 'EDIGAMI-0021', action: '2' })
      // 1. An employee, a spouse and a child enroll; the family is in an
      // HSA/CDHP health plan. The flag is on the subscriber only.
      .addSubscriber(addition, (m) =>
        m.addCoverage({ ...family, familyHsa: true }),
      )
      .addDependent({ ...addition, relationship: '01' }, (m) =>
        m.addCoverage(family),
      )
      .addDependent({ ...addition, relationship: '19' }, (m) =>
        m.addCoverage(family),
      )
      // 2. An enrolled employee whose family isn't in an HSA/CDHP plan.
      .addSubscriber(stays, (m) =>
        m.addCoverage({ ...covered('EMP'), familyHsa: false }),
      )
      // 3. A divorce (01): the spouse's coverage ends at the end of the
      // year; the employee stays.
      .addSubscriber(stays, (m) => m.addCoverage(covered('EMP')))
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
            insuranceLine: 'DEN',
            coverageLevel: 'EMP',
            start: enrolled,
            end: plainDate(2026, 12, 31),
          }),
      ),
);
