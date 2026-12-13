// `kpNw`: Kaiser Permanente Northwest, a health carrier receiving `hcaPebb`
// enrollment. It is thin like `ump`: IDs, line of business and plans, each
// cited to the HCA PEBB/SEBB 834 companion guide v4.12. `HCA-4.12 #N` is row
// N of the guide's SORT column; `HCA-4.12 PEBB codes` is its PEBB Codes
// Description sheet.
//
// The carrier's real tax ID never appears here: Kaiser NW is `EDIGAMI-KPNW`
// (RFC 00002, decision 14). The plan codes are placeholders too, like the
// other carriers'; each plan's source gives the guide's HD04 code. Classic is
// first, so it is the default plan (builder.ts, `addCoverage`).
//
// Kaiser NW gets no master policy number (REF*38 goes only to DeltaCare, UDP
// and Regence, HCA-4.12 #45), so its files differ from `ump`'s only in the
// carrier's identity, and the combination check commits none of them
// (`same`, combinations.ts).
import type { Plan, ReceiverProfile } from './profile.ts';

/** Kaiser NW's federal tax ID, replaced with a placeholder. */
const kpNwId = 'EDIGAMI-KPNW';

/** One Kaiser NW health plan, cited to its HD04 code in the guide. */
const plan = (code: string, name: string, hd04: string): Plan => ({
  code,
  line: 'HLT',
  name,
  source: `HCA-4.12 PEBB codes: ${hd04} (placeholder)`,
});

/** Kaiser Permanente Northwest, receiving from `hcaPebb`. Health only. */
export const kpNw: ReceiverProfile<'hcaPebb'> = {
  kind: 'receiver',
  name: 'kpNw',
  sender: 'hcaPebb',
  lines: { value: ['HLT'], source: 'HCA-4.12 PEBB codes' },
  plans: [
    plan('EDIGAMI-KPNW-CLASSIC', 'Kaiser NW Classic', 'D'),
    plan('EDIGAMI-KPNW-CDHP', 'Kaiser NW CDHP', 'DHSA'),
    plan('EDIGAMI-KPNW-CLASSIC-SH', 'Kaiser NW Classic SmartHealth', 'DW'),
    plan('EDIGAMI-KPNW-CDHP-SH', 'Kaiser NW CDHP SmartHealth', 'DHSW'),
  ],
  values: {
    receiverId: { value: kpNwId, source: 'HCA-4.12 #11 (placeholder)' },
    groupReceiverCode: { value: kpNwId, source: 'HCA-4.12 #23 (placeholder)' },
    payerId: { value: kpNwId, source: 'HCA-4.12 #64 (placeholder)' },
  },
};
