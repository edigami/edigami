// Everything at once (plan step 19): one changes-only file (BGN08 = 2) to
// UMP with every change the scenario set sends, one household each. It
// tests a reader against a file that mixes additions, changes and
// terminations, several INS04 reasons, loops 2100B, 2100C, 2200 and 2700,
// DTP*300, and several HD loops per member.
//
// The households, in file order:
//
//  1. an employee, a spouse and a child enroll on family coverage, with the
//     date they signed (DTP*300, which goes to Regence, so `ump`);
//  2. an employee, a domestic partner (`53`) and a foster child (`10`) enroll;
//  3. a newborn (`02`) joins an employee's coverage;
//  4. an employee's last name changes (loop 2100B);
//  5. an employee gets their mail at a PO box (loop 2100C);
//  6. an employee and a spouse move from UMP Classic to UMP Select (`22`);
//  7. a spouse leaves after a divorce (`01`); the employee and a child stay;
//  8. a spouse dies (`03`, INS12); the employee stays;
//  9. a child turns 26 and stays covered because of a disability (`21`,
//     loop 2200);
// 10. a former employee keeps coverage under COBRA (`09`);
// 11. an employee with Medicare retires (`04`), with Medicare Part D (loop
//     2700) and a signature date;
// 12. an employee's coverage ends, voluntarily (`14`);
// 13. a spouse leaves, voluntarily (`14`); the employee stays;
// 14. a coverage is cancelled before it starts (`14`).
//
// An audit record (INS03 `030`) can't go in a changes-only file
// (`audit-uses-030-xn`), so monthly-audit stays its own file.
//
// Each household is the one its own scenario sends, with that scenario's
// pinned values. The pinned SSNs are in the 9xx range no one is issued
// (identity.ts); names, addresses and the other SSNs are seeded defaults.
//
// The plan change and Part D pin UMP's plans, and loop 2700 goes to UMP only,
// so the other carriers refuse the scenario (`refused`, combinations.ts):
// this fixture is UMP's own. all-at-once-dental is its dental counterpart.
import { plainDate } from '../dates.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { ump } from '../profiles/ump.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 15);
const enrolled = plainDate(2026, 1, 1);
const nextYear = plainDate(2027, 1, 1);
const endOfYear = plainDate(2026, 12, 31);
const babyBorn = plainDate(2026, 11, 24);
const retireeSsn = '900200020';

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

// Termination (024), voluntary (14), active.
const leaves = {
  maintenanceType: '024',
  maintenanceReason: '14',
  benefitStatus: 'A',
} as const;

/** A coverage at `coverageLevel`, enrolled since the start of the year. */
const covered = (coverageLevel: string) =>
  ({ maintenanceType: '001', coverageLevel, start: enrolled }) as const;

/** A coverage at `coverageLevel` that ends at the end of the year. */
const ends = (coverageLevel: string) =>
  ({
    maintenanceType: '024',
    coverageLevel,
    start: enrolled,
    end: endOfYear,
  }) as const;

// Household 1: family coverage from January, signed on November 20.
const familySigned = {
  maintenanceType: '021',
  coverageLevel: 'FAM',
  start: nextYear,
  signatureDate: plainDate(2026, 11, 20),
} as const;

// Household 2: family coverage from January.
const family = {
  maintenanceType: '021',
  coverageLevel: 'FAM',
  start: nextYear,
} as const;

// Household 6: UMP Classic ends at the end of the year; UMP Select starts
// the next day.
const planChange = {
  maintenanceType: '001',
  maintenanceReason: '22',
  benefitStatus: 'A',
} as const;
const classicEnds = {
  ...ends('ESP'),
  plan: 'EDIGAMI-UMP-CLASSIC',
} as const;
const selectStarts = {
  maintenanceType: '021',
  coverageLevel: 'ESP',
  plan: 'EDIGAMI-UMP-SELECT',
  start: nextYear,
} as const;

/** Everything at once, sent by `hcaPebb` to `ump`. */
export const allAtOnce: Scenario = scenario(
  {
    id: 'all-at-once',
    description:
      'Fourteen households in one changes-only file: enrollments, a newborn, name and mailing address changes, a plan change, a divorce, a death, a disability, COBRA, a retiree with Medicare Part D, terminations and a cancellation.',
    tags: [
      'addition',
      'change',
      'termination',
      'dependents',
      'retiree',
      'medicare-part-d',
      'changes-only',
    ],
    profiles: { sender: hcaPebb, receiver: ump },
  },
  (b) =>
    b
      .file({ asOf, time: '1200', reference: 'EDIGAMI-0020', action: '2' })
      // 1. An employee, a spouse and a child enroll, with a signature date.
      .addSubscriber(addition, (m) => m.addCoverage(familySigned))
      .addDependent({ ...addition, relationship: '01' }, (m) =>
        m.addCoverage(familySigned),
      )
      .addDependent({ ...addition, relationship: '19', ssn: null }, (m) =>
        m.addCoverage(familySigned),
      )
      // 2. An employee, a domestic partner and a foster child enroll.
      .addSubscriber(addition, (m) => m.addCoverage(family))
      .addDependent({ ...addition, relationship: '53' }, (m) =>
        m.addCoverage(family),
      )
      .addDependent({ ...addition, relationship: '10' }, (m) =>
        m.addCoverage(family),
      )
      // 3. A newborn joins: the employee moves to ECH, and the baby, added
      // for birth (02), is covered from the birth date.
      .addSubscriber(stays, (m) => m.addCoverage(covered('ECH')))
      .addDependent(
        {
          maintenanceType: '021',
          maintenanceReason: '02',
          benefitStatus: 'A',
          relationship: '19',
          ssn: null,
          demographics: { birthDate: babyBorn },
        },
        (m) =>
          m.addCoverage({
            maintenanceType: '021',
            coverageLevel: 'ECH',
            start: babyBorn,
          }),
      )
      // 4. A last name changes; `incorrect: {}` generates the old one.
      .addSubscriber({ ...stays, incorrect: {} }, (m) =>
        m.addCoverage(covered('EMP')),
      )
      // 5. A mailing address next to the unchanged residence.
      .addSubscriber(
        {
          ...stays,
          mailingAddress: {
            lines: ['PO BOX 4821'],
            city: 'OLYMPIA',
            state: 'WA',
            zip: '98501',
          },
        },
        (m) => m.addCoverage(covered('EMP')),
      )
      // 6. A plan change for the employee and the spouse.
      .addSubscriber(planChange, (m) =>
        m.addCoverage(classicEnds).addCoverage(selectStarts),
      )
      .addDependent({ ...planChange, relationship: '01' }, (m) =>
        m.addCoverage(classicEnds).addCoverage(selectStarts),
      )
      // 7. A divorce (01): the spouse leaves; the employee and a child stay.
      .addSubscriber(stays, (m) => m.addCoverage(covered('ECH')))
      .addDependent(
        {
          maintenanceType: '024',
          maintenanceReason: '01',
          benefitStatus: 'A',
          relationship: '01',
        },
        (m) => m.addCoverage(ends('ECH')),
      )
      .addDependent(
        {
          ...stays,
          relationship: '19',
          demographics: { birthDate: plainDate(2025, 11, 20) },
        },
        (m) => m.addCoverage(covered('ECH')),
      )
      // 8. A death (03): the spouse died on December 3.
      .addSubscriber(stays, (m) => m.addCoverage(covered('EMP')))
      .addDependent(
        {
          maintenanceType: '024',
          maintenanceReason: '03',
          benefitStatus: 'A',
          relationship: '01',
          deathDate: plainDate(2026, 12, 3),
        },
        (m) => m.addCoverage(ends('EMP')),
      )
      // 9. A disability (21): the child, disabled since March 2018, turns 26
      // on December 20.
      .addSubscriber(
        { ...stays, demographics: { birthDate: plainDate(1972, 5, 14) } },
        (m) => m.addCoverage(covered('ECH')),
      )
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
        (m) => m.addCoverage(covered('ECH')),
      )
      // 10. COBRA (09): REF*1L is eligibility type C, agency ZZZ, subagency
      // ZZZ, a blank ESRD byte and gender F.
      .addSubscriber(
        {
          maintenanceType: '001',
          maintenanceReason: '09',
          benefitStatus: 'A',
          groupNumber: 'CZZZZZZ F',
          demographics: { birthDate: plainDate(1968, 9, 3), gender: 'F' },
        },
        (m) => m.addCoverage(covered('EMP')),
      )
      // 11. A retirement (04) with Medicare Parts A and B (C) and Part D
      // from January. REF*1L is eligibility type R and gender M. UMP Classic
      // carries the signature date.
      .addSubscriber(
        {
          maintenanceType: '001',
          maintenanceReason: '04',
          benefitStatus: 'A',
          medicarePlan: 'C',
          subscriberId: retireeSsn,
          ssn: retireeSsn,
          groupNumber: 'RZZZZZZ M',
          medicareClaimNumber: `${retireeSsn}A`,
          retirementDate: endOfYear,
          medicareStart: plainDate(2026, 9, 1),
          medicarePartD: { enrolled: true, date: nextYear },
          demographics: { birthDate: plainDate(1961, 9, 18), gender: 'M' },
        },
        (m) =>
          m.addCoverage({
            ...covered('EMP'),
            insuranceLine: 'HLT',
            plan: 'EDIGAMI-UMP-CLASSIC',
            signatureDate: plainDate(2026, 12, 1),
          }),
      )
      // 12. A voluntary termination (14) at the end of the year.
      .addSubscriber(leaves, (m) => m.addCoverage(ends('EMP')))
      // 13. The spouse leaves (14); the employee stays.
      .addSubscriber(stays, (m) => m.addCoverage(covered('EMP')))
      .addDependent({ ...leaves, relationship: '01' }, (m) =>
        m.addCoverage(ends('EMP')),
      )
      // 14. A cancellation (14): the coverage would have started on January 1
      // and ends that same day, so it never started.
      .addSubscriber(leaves, (m) =>
        m.addCoverage({
          maintenanceType: '024',
          coverageLevel: 'EMP',
          start: nextYear,
          end: nextYear,
        }),
      ),
);
