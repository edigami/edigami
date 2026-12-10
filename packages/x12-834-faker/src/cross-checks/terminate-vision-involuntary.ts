// Cross-check "terminate vision, involuntarily" (RFC 00002, decision 10C):
// the faker's half of the hand-written file
// fixtures/x12/834/005010X220A1/valid/cross-check-terminate-vision-involuntary.x12.
// Every field is pinned, so the faker's output must match that file byte for
// byte. Change the file and this scenario together, never one to fit the
// other's output.
//
// It covers an involuntary termination (INS04 `03`, HCA-4.12 #71) with both
// coverage dates (DTP*348 and DTP*349, HCA-4.12 #197), and a member sent
// without an address (no N3 or N4).
import { plainDate } from '../dates.ts';
import { eyeMed } from '../profiles/eye-med.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { type Scenario, scenario } from '../scenario.ts';
import { pinnedValues } from './pins.ts';

/** Cross-check: an employee's vision coverage ends involuntarily. */
export const terminateVisionInvoluntary: Scenario = scenario(
  {
    id: 'cross-check-terminate-vision-involuntary',
    description:
      "Hand-written: an employee's vision coverage ends, involuntarily, at the end of the month, in a changes-only file; no address is sent.",
    tags: ['cross-check', 'termination', 'changes-only'],
    profiles: {
      sender: hcaPebb,
      receiver: eyeMed,
      overrides: pinnedValues('EDIGAMI-EYEMED'),
    },
  },
  (b) =>
    b
      .file({
        asOf: plainDate(2027, 1, 20),
        time: '0815',
        reference: 'EDIGAMI-CC-0002',
        action: '2',
      })
      .addSubscriber(
        {
          maintenanceType: '024',
          maintenanceReason: '03',
          benefitStatus: 'A',
          employmentStatus: 'AC',
          subscriberId: '987654322',
          groupNumber: 'EDIGAMI-GROUP-1',
          name: { last: 'TESTMARSH', first: 'TESTLEE', middle: 'R' },
          ssn: '987654322',
          address: null,
          demographics: { birthDate: plainDate(1972, 5, 11), gender: 'F' },
        },
        (m) =>
          m.addCoverage({
            maintenanceType: '024',
            insuranceLine: 'VIS',
            plan: 'EDIGAMI-EYEMED',
            coverageLevel: 'EMP',
            start: plainDate(2025, 1, 1),
            end: plainDate(2027, 1, 31),
          }),
      ),
);
