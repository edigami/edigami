// `apex`: Apex Health Solutions, receiving `apexGroup` enrollment. Its
// payer ID, master policy number, line of business and one plan, each cited
// to the Apex Health Solutions 834 companion guide v1.1. `APEX-1.1 p.N`
// cites page N of the PDF.
//
// Apex's real tax ID never appears here: Apex is `EDIGAMI-APEX` (RFC 00002,
// decision 14). The guide gives it in 1000B N104 (p.8). ISA and GS IDs stay
// the base profile's placeholders, and 1000B N102 its placeholder name: the
// guide has no rows for them. REF*38 is the group number Apex assigns
// (p.8), so it is a placeholder too.
//
// Of the four HD03 codes Apex uses, `DEN`, `HMO`, `POS` and `PPO` (p.11),
// only `DEN` is a line the faker has, so the plan is dental. The guide has
// no row for HD04, so the plan's code is a placeholder.
import type { ReceiverProfile } from './profile.ts';

/** Apex's federal tax ID, replaced with a placeholder. */
const apexId = 'EDIGAMI-APEX';

/** Apex Health Solutions, receiving from `apexGroup`. Dental only. */
export const apex: ReceiverProfile<'apexGroup'> = {
  kind: 'receiver',
  name: 'apex',
  sender: 'apexGroup',
  lines: { value: ['DEN'], source: 'APEX-1.1 p.11' },
  plans: [
    {
      code: 'EDIGAMI-APEX-DEN-PLAN',
      line: 'DEN',
      name: 'Dental plan',
      source: 'APEX-1.1 p.11 (placeholder)',
    },
  ],
  values: {
    payerIdQualifier: { value: 'FI', source: 'APEX-1.1 p.8' },
    payerId: { value: apexId, source: 'APEX-1.1 p.8 (placeholder)' },
    masterPolicyNumber: {
      value: 'EDIGAMI-APEX-GROUP',
      source: 'APEX-1.1 p.8 (placeholder)',
    },
  },
};
