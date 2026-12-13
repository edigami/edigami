// "Change a subscriber's plan" (plan change, employer-carriers plan step 7):
// an enrolled employee and their spouse move from UMP Classic to UMP Select
// at the start of the year, in a changes-only file (BGN08 = 2).
//
// Both members are changes (INS03 `001`, HCA-4.12 #70) for a plan change
// (INS04 `22`, HCA-4.12 #71 and its PEBB Codes sheet), with INS05 `A` as on
// all records (HCA-4.12 #72). Each carries two HD loops (HD01 takes the INS03
// codes, HCA-4.12 #190): the old plan terminated (HD01 `024`), keeping its
// start with its last day added, and the new plan added (HD01 `021`) from the
// next day (DTP*348 and DTP*349, HCA-4.12 #197: "Change file uses both"). The
// rule `plan-change-ends-one-adds-another` checks that shape.
//
// The family's composition doesn't change, so every HD05 is `ESP` (employee
// and spouse, HCA-4.12 #194), and the spouse carries both of the
// subscriber's plans (`dependent-shares-subscriber-plan`).
//
// The plans are pinned, so the scenario is UMP's only: another carrier
// doesn't offer them (G3). Names, SSNs, the address and birth dates are
// seeded defaults (identity.ts), so the employee is the same person as in
// `change-subscriber-name`.
import { plainDate } from '../dates.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { ump } from '../profiles/ump.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 10);

// Change (001), plan change (22), active: the same for both members.
const planChange = {
  maintenanceType: '001',
  maintenanceReason: '22',
  benefitStatus: 'A',
} as const;

// UMP Classic, enrolled since the start of the year, ends on 2026-12-31.
const classicEnds = {
  maintenanceType: '024',
  coverageLevel: 'ESP',
  plan: 'EDIGAMI-UMP-CLASSIC',
  start: plainDate(2026, 1, 1),
  end: plainDate(2026, 12, 31),
} as const;

// UMP Select starts the next day.
const selectStarts = {
  maintenanceType: '021',
  coverageLevel: 'ESP',
  plan: 'EDIGAMI-UMP-SELECT',
  start: plainDate(2027, 1, 1),
} as const;

/** "Change a subscriber's plan", sent by `hcaPebb` to `ump`. */
export const changeSubscriberPlan: Scenario = scenario(
  {
    id: 'change-subscriber-plan',
    description:
      'An enrolled employee and their spouse move from one health plan to another at the start of the year, in a changes-only file: each ends the old plan and adds the new one.',
    tags: ['change', 'plan-change', 'dependents', 'changes-only'],
    profiles: { sender: hcaPebb, receiver: ump },
  },
  (b) =>
    b
      .file({ asOf, time: '0930', reference: 'EDIGAMI-0010', action: '2' })
      .addSubscriber(planChange, (m) =>
        m.addCoverage(classicEnds).addCoverage(selectStarts),
      )
      .addDependent({ ...planChange, relationship: '01' }, (m) =>
        m.addCoverage(classicEnds).addCoverage(selectStarts),
      ),
);
