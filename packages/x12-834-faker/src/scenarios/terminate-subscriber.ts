// "Terminate a subscriber" (RFC 00002, decision 8): an enrolled employee
// leaves their health coverage at the end of the month, in a changes-only
// file (BGN08 = 2).
//
// The member is a termination (INS03 `024`, HCA-4.12 #70) and, as the guide
// asks of every termination, says whether it is involuntary (`03`) or
// voluntary (`14`): here voluntary (INS04 `14`, HCA-4.12 #71). INS05 stays
// `A`, because the guide sends `A` on all records (HCA-4.12 #72). The coverage
// is terminated too (HD01 `024`, HCA-4.12 #190) and keeps its original start
// with the last day of coverage added (DTP*348 and DTP*349, HCA-4.12 #197:
// "Change file uses both").
//
// Names, SSN, address and birth date are seeded defaults (identity.ts), so the
// employee is the same person as in `change-subscriber-name`. Line and plan
// come from the receiver, so the scenario is carrier-neutral (G3).
import { plainDate } from '../dates.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { ump } from '../profiles/ump.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 10);

/** "Terminate a subscriber", sent by `hcaPebb` to `ump`. */
export const terminateSubscriber: Scenario = scenario(
  {
    id: 'terminate-subscriber',
    description:
      "An enrolled employee's health coverage ends, voluntarily, on the last day of the month, in a changes-only file.",
    tags: ['termination', 'changes-only'],
    profiles: { sender: hcaPebb, receiver: ump },
  },
  (b) =>
    b
      .file({ asOf, time: '0930', reference: 'EDIGAMI-0005', action: '2' })
      // Termination (024), voluntary (14), active: enrolled since the start
      // of the year, covered through the end of December.
      .addSubscriber(
        { maintenanceType: '024', maintenanceReason: '14', benefitStatus: 'A' },
        (m) =>
          m.addCoverage({
            maintenanceType: '024',
            coverageLevel: 'EMP',
            start: plainDate(2026, 1, 1),
            end: plainDate(2026, 12, 31),
          }),
      ),
);
