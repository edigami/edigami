// "Add a domestic partner": an enrolled employee's domestic partner joins
// their health coverage, which moves from employee only to employee and
// spouse, in a changes-only file (BGN08 = 2).
//
// The partner is an addition (INS03 `021`, initial enrollment INS04 `28`)
// with INS02 `53` (domestic partner, HCA-4.12 #69), covered from the first
// of next month. The subscriber is sent too, as a change (INS03 `001`,
// INS04 `XN`), because the family's coverage level moves to `ESP`
// (HCA-4.12 #70, #190, #194).
//
// Names, SSNs, the address and birth dates are seeded defaults. Line and
// plan come from the receiver, so the scenario is carrier-neutral (G3).
import { firstOfNextMonth, plainDate } from '../dates.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { ump } from '../profiles/ump.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 10);
const enrolled = plainDate(2026, 1, 1);

/** "Add a domestic partner", sent by `hcaPebb` to `ump`. */
export const addDomesticPartner: Scenario = scenario(
  {
    id: 'add-domestic-partner',
    description:
      "An enrolled employee's domestic partner joins their health coverage, which moves from employee only to employee and spouse, in a changes-only file.",
    tags: ['addition', 'change', 'dependents', 'changes-only'],
    profiles: { sender: hcaPebb, receiver: ump },
  },
  (b) =>
    b
      .file({ asOf, time: '0930', reference: 'EDIGAMI-0009', action: '2' })
      // Change (001), notification only (XN): the employee's coverage,
      // enrolled since the start of the year, now at ESP.
      .addSubscriber(
        { maintenanceType: '001', maintenanceReason: 'XN', benefitStatus: 'A' },
        (m) =>
          m.addCoverage({
            maintenanceType: '001',
            coverageLevel: 'ESP',
            start: enrolled,
          }),
      )
      // Addition (021), initial enrollment (28): the partner, from the first
      // of next month.
      .addDependent(
        {
          maintenanceType: '021',
          maintenanceReason: '28',
          benefitStatus: 'A',
          relationship: '53',
        },
        (m) =>
          m.addCoverage({
            maintenanceType: '021',
            coverageLevel: 'ESP',
            start: firstOfNextMonth(asOf),
          }),
      ),
);
