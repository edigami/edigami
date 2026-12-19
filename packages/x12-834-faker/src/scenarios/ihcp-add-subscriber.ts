// Indiana's first scenario (cross-validation plan, step 2c): one person
// newly eligible for HIP is assigned to a managed care entity, in a
// changes-only file (BGN08 = 2). The eligibility system reported the
// member's monthly income, which IHCP sends in ICM (IHCP-6.8 p.18), and the
// member's monthly POWER account contribution, which IHCP sends in AMT for
// HIP members (IHCP-6.8 pp.18–19). The member is eligible for HIP Plus, so a
// second loop 2300 says so, with the income and contribution in AMT
// (IHCP-6.8 pp.20, 37). The managed care entity has assigned the member a
// primary medical provider (PMP), which IHCP sends in loop 2310 under the
// first loop 2300 (IHCP-6.8 p.38).
//
// IHCP's codes:
// - INS03 `021` (add) with INS04 `28`, a new fully eligible HIP member
//   (IHCP-6.8 p.12).
// - INS08 `FT`, from the sender profile (IHCP-6.8 p.13).
// - HD05 `IND` on the first loop 2300 (IHCP-6.8 p.35).
// - ICM01 `4`, monthly (IHCP-6.8 p.18).
// - AMT01 `D2`, the monthly POWER account contribution (IHCP-6.8 p.19).
// - HD01 `030` on the second, Potential Plus, loop 2300: IHCP sends a new
//   one as an audit (IHCP-6.8 p.20).
// - AMT01 `FK`, the income, and `P3`, the POWER account contribution, on
//   that loop (IHCP-6.8 p.37).
// - NM101 `P3` and NM102 `2`, an organization, the only codes IHCP sends in
//   loop 2310; NM108 `XX`, the PMP's NPI (IHCP-6.8 p.38).
// - NM110 `72`, unknown: IHCP doesn't say, and the X12 map requires one. It
//   is one of the three Idaho lists (BCI-1.3 p.19).
//
// Every value is synthetic: placeholder IDs from the profiles and for the
// PMP, TEST-marked names, an SSN from the 900-999 area, a fake street and made-up amounts
// (identity.ts).
import { firstOfNextMonth, parseCcyymmdd, plainDate } from '../dates.ts';
import { ihcp } from '../profiles/ihcp.ts';
import { ihcpHip } from '../profiles/ihcp-hip.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 18);
const ssn = '900010023';

/** A HIP member who may get HIP Plus, from `ihcp` to `ihcpHip`. */
export const ihcpAddSubscriber: Scenario = scenario(
  {
    id: 'ihcp-add-subscriber',
    description:
      'One person newly eligible for HIP is assigned to a managed care entity, with a monthly income (ICM) and POWER account contribution (AMT), eligible for HIP Plus (AMT in a second loop 2300) and assigned a primary medical provider (loop 2310), in a changes-only file.',
    tags: [
      'addition',
      'subscriber',
      'income',
      'amounts',
      'potential-plus',
      'provider',
      'changes-only',
    ],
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
        // HIP Plus from the first of next month; HIP covers one person. The
        // PMP is a clinic, by a placeholder for its NPI. Then Potential
        // Plus, from the same day.
        (m) =>
          m
            .addCoverage({
              maintenanceType: '021',
              coverageLevel: 'IND',
              start: firstOfNextMonth(asOf),
              provider: {
                entityType: '2',
                name: 'EDIGAMI TEST CLINIC',
                idQualifier: 'XX',
                id: 'EDIGAMI-PMP-NPI',
                relationship: '72',
              },
            })
            .addCoverage({
              maintenanceType: '030',
              plan: 'EDIGAMI-IN-HIP-POTENTIAL-PLUS',
              coverageLevel: 'IND',
              start: firstOfNextMonth(asOf),
              amounts: [
                { qualifier: 'FK', amount: '1850' },
                { qualifier: 'P3', amount: '20' },
              ],
            }),
      ),
);
