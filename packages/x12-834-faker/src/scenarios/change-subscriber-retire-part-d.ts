// Medicare Part D (plan step 18): an employee with Medicare retires at the
// end of the year, keeps UMP Classic as a retiree and has Medicare Part D
// from January, in a changes-only file (BGN08 = 2).
//
// HCA sends Part D in loop 2700 (HCA-4.12 #212–239): LS*2700, an LX loop for
// the indicator (N1*75 `MCARE PRTD IND`, REF*ZZ `Y`) and one for the date
// (N1*75 `MCARE PRTD DT`, DTP*007), then LE*2700. The guide marks these rows
// "To be added": HCA's program doesn't send them yet.
//
// The guide sends loop 2700 only to Regence. Its Regence file is addressed
// to UMP (`UNIFORM MEDICAL ALL PLANS`, with UMP's tax ID and the policy
// number the plan sheet lists for UMP's plans), so Regence is `ump` here
// (rule `medicare-part-d-for-ump`). Part D goes on a Medicare member only,
// and the date only with indicator `Y` (rule
// `medicare-part-d-on-a-medicare-member`, inferred).
//
// The scenario pins UMP Classic, so the other carriers refuse it
// (`refused`, combinations.ts) instead of breaking the rule: this fixture is
// UMP's own, not a combination of another scenario.
//
// The retirement itself is change-subscriber-retire's: INS03 `001`, INS04
// `04`, REF*1L with eligibility type `R`, DTP*286, and Medicare Parts A and
// B (INS06 `C`, REF*F6, DTP*338). The SSN is in the 9xx range no one is
// issued (identity.ts). Names and the address are seeded defaults.
import { plainDate } from '../dates.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { ump } from '../profiles/ump.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 15);
const ssn = '900180018';

/** Medicare Part D, sent by `hcaPebb` to `ump`. */
export const changeSubscriberRetirePartD: Scenario = scenario(
  {
    id: 'change-subscriber-retire-part-d',
    description:
      'An employee with Medicare retires at the end of the year, keeps UMP Classic as a retiree and has Medicare Part D (loop 2700) from January, in a changes-only file.',
    tags: ['change', 'retiree', 'medicare', 'medicare-part-d', 'changes-only'],
    profiles: { sender: hcaPebb, receiver: ump },
  },
  (b) =>
    b
      .file({ asOf, time: '1000', reference: 'EDIGAMI-0019', action: '2' })
      // Change (001), retirement (04), active, Medicare Parts A and B (C).
      // REF*1L is eligibility type R, agency ZZZ, subagency ZZZ, a blank ESRD
      // byte and gender F. Part D starts the day after the retirement.
      .addSubscriber(
        {
          maintenanceType: '001',
          maintenanceReason: '04',
          benefitStatus: 'A',
          medicarePlan: 'C',
          subscriberId: ssn,
          ssn,
          groupNumber: 'RZZZZZZ F',
          medicareClaimNumber: `${ssn}A`,
          retirementDate: plainDate(2026, 12, 31),
          medicareStart: plainDate(2026, 10, 1),
          medicarePartD: { enrolled: true, date: plainDate(2027, 1, 1) },
          demographics: { birthDate: plainDate(1961, 10, 9), gender: 'F' },
        },
        // Employee only in UMP Classic since 2026-01-01; the coverage
        // doesn't change.
        (m) =>
          m.addCoverage({
            maintenanceType: '001',
            insuranceLine: 'HLT',
            plan: 'EDIGAMI-UMP-CLASSIC',
            coverageLevel: 'EMP',
            start: plainDate(2026, 1, 1),
          }),
      ),
);
