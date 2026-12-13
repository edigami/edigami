// `metLifeVision`: MetLife Vision, a vision carrier receiving `hcaPebb` enrollment.
// It is thin like `eyeMed`: IDs, line of business and one plan, each cited
// to the HCA PEBB/SEBB 834 companion guide v4.12. `HCA-4.12 #N` is row N of
// the guide's SORT column; `HCA-4.12 PEBB codes` is its PEBB Codes
// Description sheet.
//
// The carrier's real tax ID never appears here: MetLife Vision is
// `EDIGAMI-METLIFE` (RFC 00002, decision 14). The plan code is a placeholder
// too, like the other carriers'; the guide's HD04 code for MetLife Vision is
// `T3P`. It gets no master policy number (REF*38 goes only to DeltaCare,
// UDP and Regence, HCA-4.12 #45), so the combination check commits none of
// its files (`same`, combinations.ts).
import type { ReceiverProfile } from './profile.ts';

/** MetLife's federal tax ID, replaced with a placeholder. */
const metLifeId = 'EDIGAMI-METLIFE';

/** MetLife Vision, receiving from `hcaPebb`. Vision only. */
export const metLifeVision: ReceiverProfile<'hcaPebb'> = {
  kind: 'receiver',
  name: 'metLifeVision',
  sender: 'hcaPebb',
  lines: { value: ['VIS'], source: 'HCA-4.12 PEBB codes' },
  plans: [
    {
      code: 'EDIGAMI-METLIFE',
      line: 'VIS',
      name: 'MetLife Vision',
      source: 'HCA-4.12 PEBB codes: T3P (placeholder)',
    },
  ],
  values: {
    receiverId: { value: metLifeId, source: 'HCA-4.12 #11 (placeholder)' },
    groupReceiverCode: {
      value: metLifeId,
      source: 'HCA-4.12 #23 (placeholder)',
    },
    payerId: { value: metLifeId, source: 'HCA-4.12 #64 (placeholder)' },
  },
};
