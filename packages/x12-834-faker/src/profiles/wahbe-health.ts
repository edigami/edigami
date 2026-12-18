// `wahbeHealth`: a health carrier receiving `wahbe` enrollment. The WAHBE
// guide names no carrier, so this one is made up: IDs, line of business
// and one plan, each cited to the WAHBE 834 companion guide for plan year
// 2025. `WAHBE-2025 p.N` cites page N as the guide's footer numbers it.
//
// Every ID is a placeholder (RFC 00002, decision 14). The guide asks for the
// carrier's federal tax ID in ISA08, GS03 and 1000B N104 (pp.28, 30), and
// for the 16-character CMS plan ID in REF*38 (pp.14, 29); the profile sends
// `EDIGAMI-WA-HLTH` and `EDIGAMI-WA-HLTH-PLAN` instead. HD04 is
// the CMS plan name, free text (p.35), so the plan's code is a placeholder
// name too.
import type { ReceiverProfile } from './profile.ts';

/** The carrier's federal tax ID, replaced with a placeholder. */
const carrierId = 'EDIGAMI-WA-HLTH';

/** A made-up health carrier, receiving from `wahbe`. Health only. */
export const wahbeHealth: ReceiverProfile<'wahbe'> = {
  kind: 'receiver',
  name: 'wahbeHealth',
  sender: 'wahbe',
  lines: { value: ['HLT'], source: 'WAHBE-2025 p.35' },
  plans: [
    {
      code: 'EDIGAMI-WA-HLTH-SILVER',
      line: 'HLT',
      name: 'Silver health plan',
      source: 'WAHBE-2025 p.35 (placeholder)',
    },
  ],
  values: {
    receiverId: { value: carrierId, source: 'WAHBE-2025 p.28 (placeholder)' },
    groupReceiverCode: {
      value: carrierId,
      source: 'WAHBE-2025 p.28 (placeholder)',
    },
    payerId: { value: carrierId, source: 'WAHBE-2025 p.30 (placeholder)' },
    masterPolicyNumber: {
      value: 'EDIGAMI-WA-HLTH-PLAN',
      source: 'WAHBE-2025 pp.14, 29 (placeholder)',
    },
  },
};
