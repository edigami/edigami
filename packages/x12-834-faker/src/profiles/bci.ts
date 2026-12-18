// `bci`: Blue Cross of Idaho, receiving `bciGroup` enrollment. IDs, line of
// business and one plan, each cited to the Blue Cross of Idaho 834
// companion guide v1.3. `BCI-1.3 p.N` cites page N as the guide's footer
// numbers it.
//
// BCI's real tax ID never appears here: BCI is `EDIGAMI-BCI` (RFC 00002,
// decision 14). The guide gives it in ISA08 (p.5) and 1000B N104 (p.8).
// 1000B N102 stays the base profile's placeholder name; the guide gives
// BCI's own name (p.8). HD04 is BCI's plan code (p.16), so the plan's code
// is a placeholder too.
import type { ReceiverProfile } from './profile.ts';

/** BCI's federal tax ID, replaced with a placeholder. */
const bciId = 'EDIGAMI-BCI';

/** Blue Cross of Idaho, receiving from `bciGroup`. Health only. */
export const bci: ReceiverProfile<'bciGroup'> = {
  kind: 'receiver',
  name: 'bci',
  sender: 'bciGroup',
  lines: { value: ['HLT'], source: 'BCI-1.3 p.16' },
  plans: [
    {
      code: 'EDIGAMI-BCI-HLT-PLAN',
      line: 'HLT',
      name: 'Health plan',
      source: 'BCI-1.3 p.16 (placeholder)',
    },
  ],
  values: {
    receiverId: { value: bciId, source: 'BCI-1.3 p.5 (placeholder)' },
    groupReceiverCode: { value: bciId, source: 'BCI-1.3 p.6 (placeholder)' },
    payerIdQualifier: { value: 'FI', source: 'BCI-1.3 p.8' },
    payerId: { value: bciId, source: 'BCI-1.3 p.8 (placeholder)' },
  },
};
