// `deltaCare`: DeltaCare, a dental carrier receiving `hcaPebb` enrollment. It
// starts thin like `ump`: IDs, line of business and one plan, each cited to
// the HCA PEBB/SEBB 834 companion guide v4.12. `HCA-4.12 #N` is row N of the
// guide's SORT column; `HCA-4.12 PEBB codes` is its PEBB Codes Description
// sheet.
//
// The carrier's real tax ID never appears here: DeltaCare is `EDIGAMI-DELTA`
// (RFC 00002, decision 14), short because ISA08 holds at most 15 characters.
// The plan code is a placeholder too, like `ump`'s; the guide's HD04 code for
// DeltaCare is `4`.
//
// Not modelled yet: the guide sends DeltaCare a master policy number
// (REF*38, HCA-4.12 #45) that it sends to no thin-slice health or vision
// carrier. When the model gets REF*38, this profile sets it, and DeltaCare
// files start to differ from `ump` files in more than IDs (G3).
import type { ReceiverProfile } from './profile.ts';

/** DeltaCare's federal tax ID, replaced with a placeholder. */
const deltaCareId = 'EDIGAMI-DELTA';

/** DeltaCare, receiving from `hcaPebb`. Dental only. */
export const deltaCare: ReceiverProfile<'hcaPebb'> = {
  kind: 'receiver',
  name: 'deltaCare',
  sender: 'hcaPebb',
  lines: { value: ['DEN'], source: 'HCA-4.12 PEBB codes' },
  plans: [
    {
      code: 'EDIGAMI-DELTACARE',
      line: 'DEN',
      name: 'DeltaCare',
      source: 'HCA-4.12 PEBB codes: 4 (placeholder)',
    },
  ],
  values: {
    receiverId: { value: deltaCareId, source: 'HCA-4.12 #11 (placeholder)' },
    groupReceiverCode: {
      value: deltaCareId,
      source: 'HCA-4.12 #23 (placeholder)',
    },
    payerId: { value: deltaCareId, source: 'HCA-4.12 #64 (placeholder)' },
  },
};
