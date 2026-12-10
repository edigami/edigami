// Cross-check "correct a dependent's identity" (RFC 00002, decision 10C):
// the faker's half of the hand-written file
// fixtures/x12/834/005010X220A1/valid/cross-check-correct-dependent-identity.x12.
// Every field is pinned, so the faker's output must match that file byte for
// byte. Change the file and this scenario together, never one to fit the
// other's output.
//
// It covers a change (INS03 `001`, notification only `XN`, HCA-4.12 #70-71)
// to a dependent whose last name, SSN and birth date were entered wrong:
// loop 2100A is NM1*74 with the right values, and loop 2100B (NM1*70 and
// DMG) carries every wrong one. The dependent is sent without an address.
import { plainDate } from '../dates.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { ump } from '../profiles/ump.ts';
import { type Scenario, scenario } from '../scenario.ts';
import { pinnedValues } from './pins.ts';

const unchanged = {
  maintenanceType: '001',
  insuranceLine: 'HLT',
  plan: 'EDIGAMI-UMP-CLASSIC',
  coverageLevel: 'ECH',
  start: plainDate(2026, 1, 1),
} as const;

/** Cross-check: a child's misspelled name, SSN and birth date are corrected. */
export const correctDependentIdentity: Scenario = scenario(
  {
    id: 'cross-check-correct-dependent-identity',
    description:
      "Hand-written: a child's misspelled last name, SSN and birth date are corrected, with the wrong values in loop 2100B, in a changes-only file.",
    tags: [
      'cross-check',
      'change',
      'demographics',
      'dependents',
      'changes-only',
    ],
    profiles: {
      sender: hcaPebb,
      receiver: ump,
      overrides: pinnedValues('EDIGAMI-UMP'),
    },
  },
  (b) =>
    b
      .file({
        asOf: plainDate(2027, 2, 8),
        time: '1100',
        reference: 'EDIGAMI-CC-0003',
        action: '2',
      })
      .addSubscriber(
        {
          maintenanceType: '001',
          maintenanceReason: 'XN',
          benefitStatus: 'A',
          employmentStatus: 'AC',
          subscriberId: '987014323',
          groupNumber: 'EDIGAMI-GROUP-1',
          name: { last: 'TESTBROOK', first: 'TESTALEX' },
          ssn: '987014323',
          address: {
            lines: ['35 TEST LOOP'],
            city: 'TACOMA',
            state: 'WA',
            zip: '98402',
          },
          demographics: { birthDate: plainDate(1979, 8, 22), gender: 'M' },
        },
        (m) => m.addCoverage(unchanged),
      )
      .addDependent(
        {
          maintenanceType: '001',
          maintenanceReason: 'XN',
          benefitStatus: 'A',
          relationship: '19',
          groupNumber: 'EDIGAMI-GROUP-1',
          name: { last: 'TESTBROOK', first: 'TESTJO' },
          ssn: '987014324',
          address: null,
          demographics: { birthDate: plainDate(2010, 4, 3), gender: 'F' },
          incorrect: {
            name: { last: 'TESTBROOKE', first: 'TESTJO' },
            ssn: '987014325',
            demographics: { birthDate: plainDate(2010, 3, 4), gender: 'F' },
          },
        },
        (m) => m.addCoverage(unchanged),
      ),
);
