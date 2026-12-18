// Indiana's first scenario (cross-validation plan, step 2c): one person
// newly eligible for HIP is assigned to a managed care entity, in a
// changes-only file (BGN08 = 2). The eligibility system reported the
// member's monthly income, which IHCP sends in ICM (IHCP-6.8 p.18), and the
// member's monthly POWER account contribution, which IHCP sends in AMT for
// HIP members (IHCP-6.8 pp.18–19).
//
// IHCP's codes:
// - INS03 `021` (add) with INS04 `28`, a new fully eligible HIP member
//   (IHCP-6.8 p.12).
// - INS08 `FT`, from the sender profile (IHCP-6.8 p.13).
// - HD05 `IND` on the first loop 2300 (IHCP-6.8 p.35).
// - ICM01 `4`, monthly (IHCP-6.8 p.18).
// - AMT01 `D2`, the monthly POWER account contribution (IHCP-6.8 p.19).
//
// Every value is synthetic: placeholder IDs from the profiles, a TEST-marked
// name, an SSN from the 900-999 area, a fake street and made-up amounts
// (identity.ts).
import { firstOfNextMonth, parseCcyymmdd, plainDate } from '../dates.ts';
import { ihcp } from '../profiles/ihcp.ts';
import { ihcpHip } from '../profiles/ihcp-hip.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 18);
const ssn = '900010023';

/** A HIP member with an income and a contribution, from `ihcp` to `ihcpHip`. */
export const ihcpAddSubscriber: Scenario = scenario(
  {
    id: 'ihcp-add-subscriber',
    description:
      'One person newly eligible for HIP is assigned to a managed care entity, with a monthly income (ICM) and POWER account contribution (AMT), in a changes-only file.',
    tags: ['addition', 'subscriber', 'income', 'amounts', 'changes-only'],
    profiles: { sender: ihcp, receiver: ihcpHip },
  },
  (b) =>
    b
      .file({ asOf, time: '0600', reference: 'EDIGAMI-0023', action: '2' })
      // Addition (021), a new fully eligible HIP member (28), active.
      .addSubscriber(
        {
          maintenanceType: '021',
          maintenanceReason: '28',
          benefitStatus: 'A',
          subscriberId: ssn,
          name: { last: 'TESTMAPLE', first: 'TESTJORDAN' },
          ssn,
          address: {
            lines: ['418 TESTOAK ST'],
            city: 'INDIANAPOLIS',
            state: 'IN',
            zip: '46204',
          },
          demographics: { birthDate: parseCcyymmdd('19880611'), gender: 'F' },
          income: { frequency: '4', amount: '1850' },
          amounts: [{ qualifier: 'D2', amount: '20' }],
        },
        // HIP Plus from the first of next month; HIP covers one person.
        (m) =>
          m.addCoverage({
            maintenanceType: '021',
            coverageLevel: 'IND',
            start: firstOfNextMonth(asOf),
          }),
      ),
);
