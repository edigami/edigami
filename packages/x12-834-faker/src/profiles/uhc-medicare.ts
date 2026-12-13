// `uhcMedicare`: UnitedHealthcare, a health carrier receiving `hcaPebb`
// enrollment for its Medicare Advantage Prescription Drug (MAPD) plans. It is
// thin like `premera`: IDs, line of business, plans and a master policy
// number, each cited to the HCA PEBB/SEBB 834 companion guide v4.12.
// `HCA-4.12 #N` is row N of the guide's SORT column; `HCA-4.12 PEBB codes` is
// its PEBB Codes Description sheet.
//
// The carrier's real IDs never appear here: UnitedHealthcare is `EDIGAMI-UHC`
// (RFC 00002, decision 14). For GS03 the guide hard-codes a receiver code
// instead of a tax ID (HCA-4.12 #23); that is a real carrier identifier too,
// so it is a placeholder like the rest. The plan codes are placeholders as
// well; each plan's source gives the guide's HD04 code. Balance is first, so
// it is the default plan (builder.ts, `addCoverage`).
//
// Both plans are Medicare Advantage, so they are for Medicare members only:
// each is marked `medicare`, and the builder refuses either one for a member
// with no INS06 Medicare plan code (`CoverageRefusedError`). The combination
// check therefore builds only the Medicare scenarios for UnitedHealthcare;
// the rest are `refused`.
//
// The guide sends UnitedHealthcare a master policy number (REF*38,
// HCA-4.12 #45), but unlike DeltaCare's and UDP's it depends on the kind of
// file: one for changes, one for the full (audit) file, and one for a
// supplemental file, which the faker doesn't build. The real numbers stay out
// of the repo; these are placeholders. Each is the carrier's constant in a
// file of its kind, so the combination check commits one file for
// UnitedHealthcare (`carrier-constant`, combinations.ts).
import type { Plan, ReceiverProfile } from './profile.ts';

/** UnitedHealthcare's federal tax ID, replaced with a placeholder. */
const uhcId = 'EDIGAMI-UHC';

/** One UnitedHealthcare MAPD plan, cited to its HD04 code. */
const plan = (code: string, name: string, hd04: string): Plan => ({
  code,
  line: 'HLT',
  name,
  medicare: true,
  source: `HCA-4.12 PEBB codes: ${hd04} (placeholder)`,
});

/**
 * UnitedHealthcare, receiving from `hcaPebb`. Health only: Medicare
 * Advantage Prescription Drug plans Balance and Complete, for Medicare
 * members. Its REF*38 differs between change and full files.
 */
export const uhcMedicare: ReceiverProfile<'hcaPebb'> = {
  kind: 'receiver',
  name: 'uhcMedicare',
  sender: 'hcaPebb',
  lines: { value: ['HLT'], source: 'HCA-4.12 PEBB codes' },
  plans: [
    plan(
      'EDIGAMI-UHC-MAPD-BALANCE',
      'United Health Care (UHC) Medicare Advantage Prescription Drug (MAPD) Balance',
      'MB',
    ),
    plan('EDIGAMI-UHC-MAPD-COMPLETE', 'UHC MAPD Complete', 'MC'),
  ],
  values: {
    receiverId: { value: uhcId, source: 'HCA-4.12 #11 (placeholder)' },
    groupReceiverCode: {
      value: uhcId,
      source: 'HCA-4.12 #23 (placeholder for the hard-coded receiver code)',
    },
    payerId: { value: uhcId, source: 'HCA-4.12 #64 (placeholder)' },
    masterPolicyNumber: {
      value: { changes: 'EDIGAMI-UHC-CHG', fullFile: 'EDIGAMI-UHC-AUD' },
      source: 'HCA-4.12 #45 (placeholders, one per kind of file)',
    },
  },
};
