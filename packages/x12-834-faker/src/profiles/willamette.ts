// `willamette`: Willamette Dental, a dental carrier receiving `hcaPebb`
// enrollment. It is thin like `eyeMed`: IDs, line of business and one plan,
// each cited to the HCA PEBB/SEBB 834 companion guide v4.12. `HCA-4.12 #N` is
// row N of the guide's SORT column; `HCA-4.12 PEBB codes` is its PEBB Codes
// Description sheet.
//
// The carrier's real tax ID never appears here: Willamette Dental is
// `EDIGAMI-WILLAM`, short enough for ISA08 (RFC 00002, decision 14). The plan
// code is a placeholder too, like the other carriers'; the guide's HD04 code
// for Willamette Dental is `3`.
//
// Unlike DeltaCare and UDP, Willamette Dental gets no master policy number:
// the guide sends REF*38 only to DeltaCare, UDP and Regence (HCA-4.12 #45).
// So its files differ from `ump`'s only in the carrier's identity, and the
// combination check commits none of them (`same`, combinations.ts).
import type { ReceiverProfile } from './profile.ts';

/** Willamette Dental's federal tax ID, replaced with a placeholder. */
const willametteId = 'EDIGAMI-WILLAM';

/** Willamette Dental, receiving from `hcaPebb`. Dental only. */
export const willamette: ReceiverProfile<'hcaPebb'> = {
  kind: 'receiver',
  name: 'willamette',
  sender: 'hcaPebb',
  lines: { value: ['DEN'], source: 'HCA-4.12 PEBB codes' },
  plans: [
    {
      code: 'EDIGAMI-WILLAMETTE',
      line: 'DEN',
      name: 'Willamette Dental',
      source: 'HCA-4.12 PEBB codes: 3 (placeholder)',
    },
  ],
  values: {
    receiverId: { value: willametteId, source: 'HCA-4.12 #11 (placeholder)' },
    groupReceiverCode: {
      value: willametteId,
      source: 'HCA-4.12 #23 (placeholder)',
    },
    payerId: { value: willametteId, source: 'HCA-4.12 #64 (placeholder)' },
  },
};
