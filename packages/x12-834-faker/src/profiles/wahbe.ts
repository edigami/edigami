// `wahbe`: the Washington Health Benefit Exchange sending individual-market
// enrollment to its carriers. The Level 3 authority is the WAHBE 834
// companion guide for plan year 2025 (April 2024); `WAHBE-2025 p.N` cites
// page N as its footer numbers it (one less than the PDF page).
//
// WAHBE's real IDs never appear here: WAHBE is `EDIGAMI-WAHBE` (RFC 00002,
// decision 14).
//
// Where this profile departs from the guide on purpose:
// - ISA05 and ISA07 stay `ZZ` from the base profile. The guide says `30`
//   (federal tax ID) at WAHBE-2025 p.28, but placeholder IDs aren't tax IDs.
// - 1000A N103 is `94`, the WAHBE-assigned sponsor ID. The guide also allows
//   `FI` with the subscriber's SSN (p.30); the profile keeps to one.
import type { SenderProfile } from './profile.ts';

/** WAHBE's IDs, replaced with a placeholder. */
const wahbeId = 'EDIGAMI-WAHBE';

/** WAHBE sending individual-market enrollment. */
export const wahbe: SenderProfile<'wahbe'> = {
  kind: 'sender',
  name: 'wahbe',
  authority: 'WAHBE 834 companion guide, plan year 2025 (April 2024)',
  values: {
    senderId: { value: wahbeId, source: 'WAHBE-2025 p.28 (placeholder)' },
    groupSenderCode: {
      value: wahbeId,
      source: 'WAHBE-2025 p.28 (placeholder)',
    },
    sponsorIdQualifier: { value: '94', source: 'WAHBE-2025 p.30' },
    sponsorId: { value: wahbeId, source: 'WAHBE-2025 p.30 (placeholder)' },
    payerIdQualifier: { value: 'FI', source: 'WAHBE-2025 p.30' },
    employmentStatus: { value: 'AC', source: 'WAHBE-2025 p.32' },
  },
};
