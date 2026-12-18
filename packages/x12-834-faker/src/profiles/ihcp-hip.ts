// `ihcpHip`: a managed care entity receiving `ihcp` enrollment for the
// Healthy Indiana Plan (HIP). The IHCP guide names its real entities, so
// this one is made up: IDs, line of business and one plan, each cited to the
// IHCP 834 companion guide v6.8. `IHCP-6.8 p.N` cites page N as the guide's
// footer numbers it.
//
// HIP because it is the program whose rows cover the most 2100A segments:
// ICM goes to every program (p.18), AMT to HIP only (pp.18–19), and the
// second loop 2300's AMT, Potential Plus, to HIP only (p.37).
//
// Every ID is a placeholder (RFC 00002, decision 14). The guide asks for
// the four-byte ID IHCP assigns the entity in ISA08 and GS03 (p.65), and for
// its nine-digit MCE ID followed by `A` in REF*38 (p.9); the profile sends
// `EDIGAMI-IN-HIP` and `EDIGAMI-IN-HIP-A` instead. HD04 is a pipe-separated
// description whose first part is the HIP benefit plan (p.27), so the plan's
// code is a placeholder name with no pipes. 1000B N104 stays the base
// profile's placeholder: the guide has no row for it.
import type { ReceiverProfile } from './profile.ts';

/** The entity's IHCP-assigned ID, replaced with a placeholder. */
const entityId = 'EDIGAMI-IN-HIP';

/** A made-up HIP managed care entity, receiving from `ihcp`. Health only. */
export const ihcpHip: ReceiverProfile<'ihcp'> = {
  kind: 'receiver',
  name: 'ihcpHip',
  sender: 'ihcp',
  lines: { value: ['HLT'], source: 'IHCP-6.8 p.21' },
  plans: [
    {
      code: 'EDIGAMI-IN-HIP-PLUS',
      line: 'HLT',
      name: 'HIP Plus',
      source: 'IHCP-6.8 p.27 (placeholder)',
    },
    {
      // The second loop 2300, which says the member may get HIP Plus: its
      // HD04 is the Plus aid category and FPL percentage (p.31).
      code: 'EDIGAMI-IN-HIP-POTENTIAL-PLUS',
      line: 'HLT',
      name: 'HIP Potential Plus',
      source: 'IHCP-6.8 p.31 (placeholder)',
    },
  ],
  values: {
    receiverId: { value: entityId, source: 'IHCP-6.8 p.65 (placeholder)' },
    groupReceiverCode: {
      value: entityId,
      source: 'IHCP-6.8 p.65 (placeholder)',
    },
    masterPolicyNumber: {
      value: 'EDIGAMI-IN-HIP-A',
      source: 'IHCP-6.8 p.9 (placeholder)',
    },
  },
};
