// Cross-check "monthly audit of two households" (RFC 00002, decision 10C):
// the faker's half of the hand-written file
// fixtures/x12/834/005010X220A1/valid/cross-check-audit-two-households.x12.
// Every field is pinned, so the faker's output must match that file byte for
// byte. Change the file and this scenario together, never one to fit the
// other's output.
//
// It covers a full file (BGN08 `4`) where every member is an audit record
// (INS03 `030`, INS04 `XN`, HD01 `030`, HCA-4.12 #41, #70-71, #190), and two
// households with different group numbers (REF*1L) that the child repeats.
import { plainDate } from '../dates.ts';
import type { Address } from '../model.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { ump } from '../profiles/ump.ts';
import { type Scenario, scenario } from '../scenario.ts';
import { pinnedValues } from './pins.ts';

const audit = {
  maintenanceType: '030',
  maintenanceReason: 'XN',
  benefitStatus: 'A',
} as const;
const cove: Address = {
  lines: ['4100 TEST BLVD'],
  city: 'YAKIMA',
  state: 'WA',
  zip: '98901',
};
const coveCoverage = {
  maintenanceType: '030',
  insuranceLine: 'HLT',
  plan: 'EDIGAMI-UMP-CLASSIC',
  coverageLevel: 'ECH',
  start: plainDate(2025, 7, 1),
} as const;

/** Cross-check: the monthly full file for two households. */
export const auditTwoHouseholds: Scenario = scenario(
  {
    id: 'cross-check-audit-two-households',
    description:
      'Hand-written: the monthly full file for two households in different groups, one employee alone and one employee with a child, every member an audit record.',
    tags: ['cross-check', 'audit', 'dependents', 'full-file'],
    profiles: {
      sender: hcaPebb,
      receiver: ump,
      overrides: pinnedValues('EDIGAMI-UMP'),
    },
  },
  (b) =>
    b
      .file({
        asOf: plainDate(2027, 4, 30),
        time: '2300',
        reference: 'EDIGAMI-CC-0004',
        action: '4',
      })
      .addSubscriber(
        {
          ...audit,
          employmentStatus: 'AC',
          subscriberId: '987654326',
          groupNumber: 'EDIGAMI-GROUP-1',
          name: { last: 'TESTSOUND', first: 'TESTROBIN' },
          ssn: '987654326',
          address: {
            lines: ['7 TEST CT'],
            city: 'BELLINGHAM',
            state: 'WA',
            zip: '98225',
          },
          demographics: { birthDate: plainDate(1966, 11, 30), gender: 'F' },
        },
        (m) =>
          m.addCoverage({
            maintenanceType: '030',
            insuranceLine: 'HLT',
            plan: 'EDIGAMI-UMP-CLASSIC',
            coverageLevel: 'EMP',
            start: plainDate(2024, 1, 1),
          }),
      )
      .addSubscriber(
        {
          ...audit,
          employmentStatus: 'AC',
          subscriberId: '987654327',
          groupNumber: 'EDIGAMI-GROUP-2',
          name: { last: 'TESTCOVE', first: 'TESTMORGAN', middle: 'E' },
          ssn: '987654327',
          address: cove,
          demographics: { birthDate: plainDate(1990, 2, 18), gender: 'M' },
        },
        (m) => m.addCoverage(coveCoverage),
      )
      .addDependent(
        {
          ...audit,
          relationship: '19',
          groupNumber: 'EDIGAMI-GROUP-2',
          name: { last: 'TESTCOVE', first: 'TESTRILEY' },
          ssn: '987654328',
          address: cove,
          demographics: { birthDate: plainDate(2020, 6, 5), gender: 'M' },
        },
        (m) => m.addCoverage(coveCoverage),
      ),
);
