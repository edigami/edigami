// `davisVision`: Davis Vision, a vision carrier receiving `hcaPebb` enrollment.
// It is thin like `eyeMed`: IDs, line of business and one plan, each cited
// to the HCA PEBB/SEBB 834 companion guide v4.12. `HCA-4.12 #N` is row N of
// the guide's SORT column; `HCA-4.12 PEBB codes` is its PEBB Codes
// Description sheet.
//
// The carrier's real tax ID never appears here: Davis Vision is
// `EDIGAMI-DAVIS` (RFC 00002, decision 14). The plan code is a placeholder
// too, like the other carriers'; the guide's HD04 code for Davis Vision is
// `T1P`. It gets no master policy number (REF*38 goes only to DeltaCare,
// UDP and Regence, HCA-4.12 #45), so the combination check commits none of
// its files (`same`, combinations.ts).
import type { ReceiverProfile } from './profile.ts';

/** Davis Vision's federal tax ID, replaced with a placeholder. */
const davisId = 'EDIGAMI-DAVIS';

/** Davis Vision, receiving from `hcaPebb`. Vision only. */
export const davisVision: ReceiverProfile<'hcaPebb'> = {
  kind: 'receiver',
  name: 'davisVision',
  sender: 'hcaPebb',
  lines: { value: ['VIS'], source: 'HCA-4.12 PEBB codes' },
  plans: [
    {
      code: 'EDIGAMI-DAVIS',
      line: 'VIS',
      name: 'Davis Vision',
      source: 'HCA-4.12 PEBB codes: T1P (placeholder)',
    },
  ],
  values: {
    receiverId: { value: davisId, source: 'HCA-4.12 #11 (placeholder)' },
    groupReceiverCode: { value: davisId, source: 'HCA-4.12 #23 (placeholder)' },
    payerId: { value: davisId, source: 'HCA-4.12 #64 (placeholder)' },
  },
};
