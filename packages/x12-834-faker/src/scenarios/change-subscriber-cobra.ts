// COBRA (plan step 13): a former employee keeps their coverage under COBRA
// continuation, in a changes-only file (BGN08 = 2).
//
// The employee is a change (INS03 `001`, HCA-4.12 #70) for reason `09`, which
// X12 names "COBRA"; HCA-4.12 #71 lists its reason codes through a reference
// table, so the code is inferred. HCA doesn't use INS07, the COBRA qualifying
// event (HCA-4.12 #74), and sends INS05 `A` and INS08 `AC` on all records
// (#72, #75), so COBRA shows only in the reason and in REF*1L.
//
// REF*1L is 9 bytes (HCA-4.12 #86–91): the eligibility type, `C` for COBRA
// (inferred: #87 gives `C` only as an example), the agency and subagency
// (3 bytes each, the placeholder `ZZZ` here, not a real HCA agency code), the
// ESRD byte (always blank), and the gender, which matches DMG03. The rule
// `cobra-eligibility-type` keeps reason `09` on a member whose REF*1L begins
// with `C`.
//
// The coverage doesn't change: HD01 `001`, HD05 `EMP` (employee only) and
// its start at the beginning of the year (HCA-4.12 #190, #194, #197).
//
// The birth date and gender are given, so REF*1L's last byte matches DMG;
// names, SSNs and the address are seeded defaults (identity.ts). Line and
// plan come from the receiver, so the scenario is carrier-neutral (G3).
import { plainDate } from '../dates.ts';
import { hcaPebb } from '../profiles/hca-pebb.ts';
import { ump } from '../profiles/ump.ts';
import { type Scenario, scenario } from '../scenario.ts';

const asOf = plainDate(2026, 12, 11);
const enrolled = plainDate(2026, 1, 1);

/** COBRA, sent by `hcaPebb` to `ump`. */
export const changeSubscriberCobra: Scenario = scenario(
  {
    id: 'change-subscriber-cobra',
    description:
      'A former employee keeps their coverage under COBRA continuation, in a changes-only file.',
    tags: ['change', 'cobra', 'changes-only'],
    profiles: { sender: hcaPebb, receiver: ump },
  },
  (b) =>
    b
      .file({ asOf, time: '1100', reference: 'EDIGAMI-0016', action: '2' })
      // Change (001), COBRA (09), active: the former employee. REF*1L is
      // eligibility type C, agency ZZZ, subagency ZZZ, a blank ESRD byte and
      // gender F.
      .addSubscriber(
        {
          maintenanceType: '001',
          maintenanceReason: '09',
          benefitStatus: 'A',
          groupNumber: 'CZZZZZZ F',
          demographics: { birthDate: plainDate(1968, 9, 3), gender: 'F' },
        },
        (m) =>
          m.addCoverage({
            maintenanceType: '001',
            coverageLevel: 'EMP',
            start: enrolled,
          }),
      ),
);
