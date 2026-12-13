// Cross-check "add a family to dental" (RFC 00002, decision 10C): the
// faker's half of the hand-written file
// fixtures/x12/834/005010X220A1/valid/cross-check-add-family-dental.x12.
// Every field is pinned, so the faker's output must match that file byte for
// byte. Change the file and this scenario together, never one to fit the
// other's output.
//
// It covers dependents (spouse `01`, child `19`), a two-line address
// repeated for each member, a middle name, and a child without an SSN
// (NM108–109 left out).
import { plainDate } from '../dates.ts';
import type { Address } from '../model.ts';
import { deltaCare } from '../profiles/delta-care.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { type Scenario, scenario } from '../scenario.ts';
import { pinnedValues } from './pins.ts';

const home: Address = {
  lines: ['200 TEST AVE', 'APT 3'],
  city: 'SPOKANE',
  state: 'WA',
  zip: '99201',
};
const family = {
  maintenanceType: '021',
  insuranceLine: 'DEN',
  plan: 'EDIGAMI-DELTACARE',
  coverageLevel: 'FAM',
  start: plainDate(2027, 4, 1),
} as const;

/** Cross-check: an employee, spouse and child enroll in dental. */
export const addFamilyDental: Scenario = scenario(
  {
    id: 'cross-check-add-family-dental',
    description:
      'Hand-written: an employee enrolls in dental with a spouse and a child, in a changes-only file.',
    tags: ['cross-check', 'addition', 'dependents', 'changes-only'],
    profiles: {
      sender: hcaPebb,
      receiver: deltaCare,
      overrides: pinnedValues('EDIGAMI-DELTA', 'EDIGAMI-DELTA-POLICY'),
    },
  },
  (b) =>
    b
      .file({
        asOf: plainDate(2027, 3, 15),
        time: '1405',
        reference: 'EDIGAMI-CC-0001',
        action: '2',
      })
      .addSubscriber(
        {
          maintenanceType: '021',
          maintenanceReason: '28',
          benefitStatus: 'A',
          employmentStatus: 'AC',
          subscriberId: '987014320',
          groupNumber: 'EDIGAMI-GROUP-1',
          name: { last: 'TESTHOLLOW', first: 'TESTPAT' },
          ssn: '987014320',
          address: home,
          demographics: { birthDate: plainDate(1985, 7, 4), gender: 'M' },
        },
        (m) => m.addCoverage(family),
      )
      .addDependent(
        {
          maintenanceType: '021',
          maintenanceReason: '28',
          benefitStatus: 'A',
          relationship: '01',
          groupNumber: 'EDIGAMI-GROUP-1',
          name: { last: 'TESTHOLLOW', first: 'TESTSAM', middle: 'J' },
          ssn: '987014321',
          address: home,
          demographics: { birthDate: plainDate(1987, 2, 12), gender: 'F' },
        },
        (m) => m.addCoverage(family),
      )
      .addDependent(
        {
          maintenanceType: '021',
          maintenanceReason: '28',
          benefitStatus: 'A',
          relationship: '19',
          groupNumber: 'EDIGAMI-GROUP-1',
          name: { last: 'TESTHOLLOW', first: 'TESTKIM', middle: 'Q' },
          ssn: null,
          address: home,
          demographics: { birthDate: plainDate(2015, 9, 30), gender: 'F' },
        },
        (m) => m.addCoverage(family),
      ),
);
