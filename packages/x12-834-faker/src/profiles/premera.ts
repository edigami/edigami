// `premera`: Premera Blue Cross, a health carrier receiving `hcaPebb`
// enrollment for its Medicare Supplement plans. It is thin like `ump`: IDs,
// line of business and plans, each cited to the HCA PEBB/SEBB 834 companion
// guide v4.12. `HCA-4.12 #N` is row N of the guide's SORT column;
// `HCA-4.12 PEBB codes` is its PEBB Codes Description sheet, which names the
// carrier `PBC`.
//
// The carrier's real tax ID never appears here: Premera is `EDIGAMI-PREMERA`
// (RFC 00002, decision 14). The plan codes are placeholders too, like the
// other carriers'; each plan's source gives the guide's HD04 code. Plan F is
// first, so it is the default plan (builder.ts, `addCoverage`).
//
// Both plans supplement Medicare, so they are for Medicare members only:
// each is marked `medicare`, and the builder refuses either one for a
// member with no INS06 Medicare plan code (`CoverageRefusedError`). The
// combination check therefore builds only the Medicare scenarios for
// Premera; the rest are `refused`.
//
// Premera gets no master policy number (REF*38 goes only to DeltaCare, UDP
// and Regence, HCA-4.12 #45), so its files differ from `ump`'s only in the
// carrier's identity, and the combination check commits none of them
// (`same`, combinations.ts).
import type { Plan, ReceiverProfile } from './profile.ts';

/** Premera's federal tax ID, replaced with a placeholder. */
const premeraId = 'EDIGAMI-PREMERA';

/** One Premera Medicare Supplement plan, cited to its HD04 code. */
const plan = (code: string, name: string, hd04: string): Plan => ({
  code,
  line: 'HLT',
  name,
  medicare: true,
  source: `HCA-4.12 PEBB codes: ${hd04} (placeholder)`,
});

/**
 * Premera Blue Cross, receiving from `hcaPebb`. Health only: Medicare
 * Supplement Plans F and G, for Medicare members.
 */
export const premera: ReceiverProfile<'hcaPebb'> = {
  kind: 'receiver',
  name: 'premera',
  sender: 'hcaPebb',
  lines: { value: ['HLT'], source: 'HCA-4.12 PEBB codes' },
  plans: [
    plan('EDIGAMI-PREMERA-PLAN-F', 'PBC Medicare Supp Plan F', 'F'),
    plan('EDIGAMI-PREMERA-PLAN-G', 'PBC Medicare Supp Plan G', 'G'),
  ],
  values: {
    receiverId: { value: premeraId, source: 'HCA-4.12 #11 (placeholder)' },
    groupReceiverCode: {
      value: premeraId,
      source: 'HCA-4.12 #23 (placeholder)',
    },
    payerId: { value: premeraId, source: 'HCA-4.12 #64 (placeholder)' },
  },
};
