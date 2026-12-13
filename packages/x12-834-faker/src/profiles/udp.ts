// `udp`: the Uniform Dental Plan, a dental carrier receiving `hcaPebb`
// enrollment. It is thin like `deltaCare`: IDs, line of business, one plan
// and a master policy number, each cited to the HCA PEBB/SEBB 834 companion
// guide v4.12. `HCA-4.12 #N` is row N of the guide's SORT column;
// `HCA-4.12 PEBB codes` is its PEBB Codes Description sheet.
//
// The carrier's real tax ID never appears here: UDP is `EDIGAMI-UDP` (RFC
// 00002, decision 14). The plan code is a placeholder too, like the other
// carriers'; the guide's HD04 code for the Uniform Dental Plan is `1`.
//
// Like DeltaCare, UDP gets a master policy number (REF*38, HCA-4.12 #43–45).
// The real number comes from HCA's database, not the guide, so this one is a
// placeholder. It is the same in every file, so the combination check
// commits it once (`carrier-constant`, combinations.ts).
import type { ReceiverProfile } from './profile.ts';

/** UDP's federal tax ID, replaced with a placeholder. */
const udpId = 'EDIGAMI-UDP';

/** The Uniform Dental Plan, receiving from `hcaPebb`. Dental only. */
export const udp: ReceiverProfile<'hcaPebb'> = {
  kind: 'receiver',
  name: 'udp',
  sender: 'hcaPebb',
  lines: { value: ['DEN'], source: 'HCA-4.12 PEBB codes' },
  plans: [
    {
      code: 'EDIGAMI-UDP',
      line: 'DEN',
      name: 'Uniform Dental Plan',
      source: 'HCA-4.12 PEBB codes: 1 (placeholder)',
    },
  ],
  values: {
    receiverId: { value: udpId, source: 'HCA-4.12 #11 (placeholder)' },
    groupReceiverCode: { value: udpId, source: 'HCA-4.12 #23 (placeholder)' },
    payerId: { value: udpId, source: 'HCA-4.12 #64 (placeholder)' },
    masterPolicyNumber: {
      value: 'EDIGAMI-UDP-POLICY',
      source: 'HCA-4.12 #45 (placeholder)',
    },
  },
};
