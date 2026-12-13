// Retirement (plan step 15): an employee who turned 65 in November retires at
// the end of the year and keeps their coverage as a Medicare retiree, in a
// changes-only file (BGN08 = 2).
//
// The employee is a change (INS03 `001`, HCA-4.12 #70) for reason `04`, which
// X12 names "Retirement"; HCA-4.12 #71 lists its reason codes through a
// reference table, so the code is inferred. HCA sends INS05 `A` and INS08
// `AC` on all records (#72, #75), retirees included, so retirement shows in
// the reason, in REF*1L and in the retirement date.
//
// REF*1L is 9 bytes (HCA-4.12 #86–91): the eligibility type, `R` for retiree
// (inferred: #87 gives only examples), the agency and subagency (the
// placeholder `ZZZ`, not a real HCA agency code), the blank ESRD byte, and
// the gender, which matches DMG03. DTP*286 is the subscriber's retirement
// date (#110); the rule `retiree-eligibility-type` keeps reason `04` on a
// subscriber with both.
//
// The employee has Medicare Parts A and B: INS06 `C` (HCA-4.12 #73), the
// Medicare claim number in REF*F6 (#94–95) and the date Medicare starts in
// DTP*338 (#110), the first of the month they turned 65. The rule
// `medicare-plan-code` keeps the three together. The claim number is the
// SSN followed by `A`, the form of a health insurance claim number; the SSN
// is in the 9xx range no one is issued (identity.ts), so neither is real.
//
// The coverage doesn't change: HD01 `001`, HD05 `EMP` (employee only) and
// its start at the beginning of the year (HCA-4.12 #190, #194, #197). Names
// and the address are seeded defaults (identity.ts). Line and plan come from
// the receiver, so the scenario is carrier-neutral (G3).
import type { Transaction834Builder } from '../builder.ts';
import { plainDate } from '../dates.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { ump } from '../profiles/ump.ts';
import { type Scenario, type ScenarioMeta, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 14);
const enrolled = plainDate(2026, 1, 1);
const ssn = '900150015';

/** What retirement is, with `ump` as its carrier. */
export const changeSubscriberRetireMeta: ScenarioMeta<'hcaPebb'> = {
  id: 'change-subscriber-retire',
  description:
    'An employee with Medicare retires at the end of the year and keeps their coverage as a retiree, in a changes-only file.',
  tags: ['change', 'retiree', 'medicare', 'changes-only'],
  profiles: { sender: hcaPebb, receiver: ump },
};

/** Adds the header and the retiree; shared with its combinations. */
export const defineChangeSubscriberRetire = (
  b: Transaction834Builder<'hcaPebb'>,
): unknown =>
  b
    .file({ asOf, time: '1100', reference: 'EDIGAMI-0018', action: '2' })
    // Change (001), retirement (04), active, Medicare Parts A and B (C).
    // REF*1L is eligibility type R, agency ZZZ, subagency ZZZ, a blank ESRD
    // byte and gender M.
    .addSubscriber(
      {
        maintenanceType: '001',
        maintenanceReason: '04',
        benefitStatus: 'A',
        medicarePlan: 'C',
        subscriberId: ssn,
        ssn,
        groupNumber: 'RZZZZZZ M',
        medicareClaimNumber: `${ssn}A`,
        retirementDate: plainDate(2026, 12, 31),
        medicareStart: plainDate(2026, 11, 1),
        demographics: { birthDate: plainDate(1961, 11, 2), gender: 'M' },
      },
      (m) =>
        m.addCoverage({
          maintenanceType: '001',
          coverageLevel: 'EMP',
          start: enrolled,
        }),
    );

/** Retirement, sent by `hcaPebb` to `ump`. */
export const changeSubscriberRetire: Scenario = scenario(
  changeSubscriberRetireMeta,
  defineChangeSubscriberRetire,
);
