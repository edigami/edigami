// `ihcp`: Indiana Health Coverage Programs (Indiana Medicaid) sending
// enrollment to its managed care entities. The Level 3 authority is the IHCP
// 834 companion guide v6.8 (October 2026); `IHCP-6.8 p.N` cites page N as its
// footer numbers it (the same as the PDF page).
//
// IHCP's real IDs never appear here: IHCP is `EDIGAMI-IHCP` (RFC 00002,
// decision 14).
//
// Where this profile departs from the guide on purpose:
// - ISA05 and ISA07 stay `ZZ` from the base profile. The guide doesn't name
//   them.
// - 1000A N102 stays the base profile's placeholder. The guide gives IHCP's
//   own name at IHCP-6.8 p.9.
// - 1000A N103 stays the base profile's `FI`. The guide gives only N104.
import type { SenderProfile } from './profile.ts';

/** IHCP's IDs, replaced with a placeholder. */
const ihcpId = 'EDIGAMI-IHCP';

/** IHCP sending Medicaid enrollment. */
export const ihcp: SenderProfile<'ihcp'> = {
  kind: 'sender',
  name: 'ihcp',
  authority: 'IHCP 834 companion guide v6.8 (October 2026)',
  values: {
    senderId: { value: ihcpId, source: 'IHCP-6.8 p.65 (placeholder)' },
    groupSenderCode: { value: ihcpId, source: 'IHCP-6.8 p.65 (placeholder)' },
    sponsorId: { value: ihcpId, source: 'IHCP-6.8 p.9 (placeholder)' },
    employmentStatus: { value: 'FT', source: 'IHCP-6.8 p.13' },
  },
};
