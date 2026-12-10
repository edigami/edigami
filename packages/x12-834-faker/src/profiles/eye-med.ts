// `eyeMed`: EyeMed Vision, a vision carrier receiving `hcaPebb` enrollment.
// It starts thin like `ump`: IDs, line of business and one plan, each cited
// to the HCA PEBB/SEBB 834 companion guide v4.12. `HCA-4.12 #N` is row N of
// the guide's SORT column; `HCA-4.12 PEBB codes` is its PEBB Codes
// Description sheet.
//
// The carrier's real tax ID never appears here: EyeMed is `EDIGAMI-EYEMED`
// (RFC 00002, decision 14). The plan code is a placeholder too, like
// `ump`'s; the guide's HD04 code for EyeMed Vision is `T2P`.
import type { ReceiverProfile } from './profile.ts';

/** EyeMed's federal tax ID, replaced with a placeholder. */
const eyeMedId = 'EDIGAMI-EYEMED';

/** EyeMed Vision, receiving from `hcaPebb`. Vision only. */
export const eyeMed: ReceiverProfile<'hcaPebb'> = {
  kind: 'receiver',
  name: 'eyeMed',
  sender: 'hcaPebb',
  lines: { value: ['VIS'], source: 'HCA-4.12 PEBB codes' },
  plans: [
    {
      code: 'EDIGAMI-EYEMED',
      line: 'VIS',
      name: 'EyeMed Vision',
      source: 'HCA-4.12 PEBB codes: T2P (placeholder)',
    },
  ],
  values: {
    receiverId: { value: eyeMedId, source: 'HCA-4.12 #11 (placeholder)' },
    groupReceiverCode: {
      value: eyeMedId,
      source: 'HCA-4.12 #23 (placeholder)',
    },
    payerId: { value: eyeMedId, source: 'HCA-4.12 #64 (placeholder)' },
  },
};
