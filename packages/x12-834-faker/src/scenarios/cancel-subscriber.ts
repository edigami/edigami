// "Cancel, where coverage never started" (RFC 00002, decision 8): an employee
// enrolled for health coverage that would start on the first of next month
// withdraws before it starts, in a changes-only file (BGN08 = 2).
//
// The HCA guide has no separate cancel code: a cancel is a termination (INS03
// `024`, HCA-4.12 #70) whose coverage ends on the day it starts. It says
// whether it is involuntary (`03`) or voluntary (`14`): here voluntary (INS04
// `14`, HCA-4.12 #71). INS05 stays `A`, as on all records (HCA-4.12 #72). The
// coverage is terminated too (HD01 `024`, HCA-4.12 #190) and sends both dates
// (DTP*348 and DTP*349, HCA-4.12 #197: "Change file uses both"), here the same
// day: the rule `coverage-ends-on-or-after-start` allows equal dates.
//
// Names, SSN, address and birth date are seeded defaults (identity.ts), so the
// employee is the same person as in `change-subscriber-name`. Line and plan
// come from the receiver, so the scenario is carrier-neutral (G3).
import { plainDate } from '../dates.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { ump } from '../profiles/ump.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 10);
const wouldStart = plainDate(2027, 1, 1);

/** "Cancel, where coverage never started", sent by `hcaPebb` to `ump`. */
export const cancelSubscriber: Scenario = scenario(
  {
    id: 'cancel-subscriber',
    description:
      "An employee's health coverage is cancelled, voluntarily, before it starts on the first of next month, in a changes-only file: it ends on the day it would have started.",
    tags: ['termination', 'cancel', 'changes-only'],
    profiles: { sender: hcaPebb, receiver: ump },
  },
  (b) =>
    b
      .file({ asOf, time: '0930', reference: 'EDIGAMI-0007', action: '2' })
      // Termination (024), voluntary (14), active: the coverage would have
      // started on January 1 and ends that same day, so it never started.
      .addSubscriber(
        { maintenanceType: '024', maintenanceReason: '14', benefitStatus: 'A' },
        (m) =>
          m.addCoverage({
            maintenanceType: '024',
            coverageLevel: 'EMP',
            start: wouldStart,
            end: wouldStart,
          }),
      ),
);
