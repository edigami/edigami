// `ump`: the Uniform Medical Plan, a health carrier receiving `hcaPebb`
// enrollment. It starts thin: IDs, line of business and one plan, each cited
// to the HCA PEBB/SEBB 834 companion guide v4.12. `HCA-4.12 #N` is row N of
// the guide's SORT column; `HCA-4.12 PEBB codes` is its PEBB Codes
// Description sheet.
//
// The carrier's real tax ID never appears here: UMP is `EDIGAMI-UMP` (RFC
// 00002, decision 14). The plan code is a placeholder too, so the step 8
// fixture keeps its bytes; the guide's HD04 code for UMP Classic is `U`.
import type { ReceiverProfile } from './profile.ts';

/** UMP's federal tax ID, replaced with a placeholder. */
const umpId = 'EDIGAMI-UMP';

/** The Uniform Medical Plan, receiving from `hcaPebb`. */
export const ump: ReceiverProfile<'hcaPebb'> = {
  kind: 'receiver',
  name: 'ump',
  sender: 'hcaPebb',
  lines: { value: ['HLT'], source: 'HCA-4.12 PEBB codes' },
  plans: [
    {
      code: 'EDIGAMI-UMP-CLASSIC',
      line: 'HLT',
      name: 'UMP Classic',
      source: 'HCA-4.12 PEBB codes: U (placeholder)',
    },
  ],
  values: {
    receiverId: { value: umpId, source: 'HCA-4.12 #11 (placeholder)' },
    groupReceiverCode: { value: umpId, source: 'HCA-4.12 #23 (placeholder)' },
    payerId: { value: umpId, source: 'HCA-4.12 #64 (placeholder)' },
  },
};
