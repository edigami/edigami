// Signature date (plan step 14): an employee enrolls with Kaiser WA, which
// gets the date the enrollment was signed, in a changes-only file
// (BGN08 = 2).
//
// HCA sends DTP*300, the signature date, in loop 2300 only to Medicare
// Advantage, Kaiser WA, Kaiser NW and Regence (HCA-4.12 #202). On an addition
// (HD01 `021`) it is the date the signature takes effect; here it falls
// before the coverage starts. The rule `signature-date-for-kaiser-and-medicare`
// keeps it to those carriers.
//
// The scenario pins Kaiser WA's Classic plan, so the other carriers refuse it
// (`refused`, combinations.ts) instead of breaking the rule: this fixture is
// Kaiser WA's own, not a combination of another scenario.
//
// The member's identity and address are seeded defaults (identity.ts).
import { plainDate } from '../dates.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { kpWa } from '../profiles/kp-wa.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 12);

/** A signature date, sent by `hcaPebb` to `kpWa`. */
export const addSubscriberSignatureDate: Scenario = scenario(
  {
    id: 'add-subscriber-signature-date',
    description:
      'One employee enrolls with Kaiser WA, which gets the date the enrollment was signed (DTP*300), in a changes-only file.',
    tags: ['addition', 'subscriber', 'signature-date', 'changes-only'],
    profiles: { sender: hcaPebb, receiver: kpWa },
  },
  (b) =>
    b
      .file({ asOf, time: '1100', reference: 'EDIGAMI-0017', action: '2' })
      // Addition (021), initial enrollment (28), active.
      .addSubscriber(
        {
          maintenanceType: '021',
          maintenanceReason: '28',
          benefitStatus: 'A',
        },
        // Employee only in Kaiser WA Classic from 2027-01-01, signed on
        // 2026-11-20.
        (m) =>
          m.addCoverage({
            maintenanceType: '021',
            insuranceLine: 'HLT',
            plan: 'EDIGAMI-KPWA-CLASSIC',
            coverageLevel: 'EMP',
            start: plainDate(2027, 1, 1),
            signatureDate: plainDate(2026, 11, 20),
          }),
      ),
);
