// `hcaPebb`: the WA Health Care Authority sending PEBB (public employees)
// enrollment to its carriers. The Level 3 authority is the HCA PEBB/SEBB 834
// companion guide v4.12 (draft, May 2026); `HCA-4.12 #N` cites row N of its
// SORT column.
//
// The guide's real tax IDs never appear here: HCA is `EDIGAMI-HCA` (RFC 00002,
// decision 14).
//
// Where this profile departs from the guide on purpose:
// - ISA05 and ISA07 stay `ZZ` from the base profile. The guide says `30`
//   (federal tax ID) at HCA-4.12 #8 and #10, but placeholder IDs aren't tax
//   IDs.
// - 1000A N102 stays the base profile's placeholder. The guide gives
//   `WASHINGTON STATE HCA ERB` at HCA-4.12 #56 and another name in its
//   examples (RFC 00002, decision 3).
import type { SenderProfile } from './profile.ts';

/** HCA's federal tax ID, replaced with a placeholder. */
const hcaId = 'EDIGAMI-HCA';

/** HCA sending PEBB enrollment. */
export const hcaPebb: SenderProfile<'hcaPebb'> = {
  kind: 'sender',
  name: 'hcaPebb',
  authority: 'HCA PEBB/SEBB 834 companion guide v4.12 (draft, May 2026)',
  values: {
    senderId: { value: hcaId, source: 'HCA-4.12 #9 (placeholder)' },
    groupSenderCode: { value: hcaId, source: 'HCA-4.12 #22 (placeholder)' },
    sponsorIdQualifier: { value: 'FI', source: 'HCA-4.12 #57' },
    sponsorId: { value: hcaId, source: 'HCA-4.12 #58 (placeholder)' },
    payerIdQualifier: { value: 'FI', source: 'HCA-4.12 #63' },
    employmentStatus: { value: 'AC', source: 'HCA-4.12 #75' },
  },
};
