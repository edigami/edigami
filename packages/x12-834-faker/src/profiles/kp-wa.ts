// `kpWa`: Kaiser Permanente of Washington, a health carrier receiving
// `hcaPebb` enrollment. It is thin like `ump`: IDs, line of business and
// plans, each cited to the HCA PEBB/SEBB 834 companion guide v4.12.
// `HCA-4.12 #N` is row N of the guide's SORT column; `HCA-4.12 PEBB codes` is
// its PEBB Codes Description sheet.
//
// The carrier's real tax ID never appears here: Kaiser WA is `EDIGAMI-KPWA`
// (RFC 00002, decision 14). The plan codes are placeholders too, like the
// other carriers'; each plan's source gives the guide's HD04 code. Classic is
// first, so it is the default plan (builder.ts, `addCoverage`).
//
// The sheet's Kaiser WA Medicare plan (`CMED`) is for Medicare members, so
// it is marked `medicare` and the builder refuses it for a member with no
// INS06. It is listed so the carrier's plans match the sheet; no scenario
// picks it.
//
// Kaiser WA gets no master policy number (REF*38 goes only to DeltaCare, UDP
// and Regence, HCA-4.12 #45), so its files differ from `ump`'s only in the
// carrier's identity, and the combination check commits none of them
// (`same`, combinations.ts).
import type { Plan, ReceiverProfile } from './profile.ts';

/** Kaiser WA's federal tax ID, replaced with a placeholder. */
const kpWaId = 'EDIGAMI-KPWA';

/** One Kaiser WA health plan, cited to its HD04 code in the guide. */
const plan = (
  code: string,
  name: string,
  hd04: string,
  medicare?: true,
): Plan => ({
  code,
  line: 'HLT',
  name,
  ...(medicare === undefined ? {} : { medicare }),
  source: `HCA-4.12 PEBB codes: ${hd04} (placeholder)`,
});

/** Kaiser Permanente of Washington, receiving from `hcaPebb`. Health only. */
export const kpWa: ReceiverProfile<'hcaPebb'> = {
  kind: 'receiver',
  name: 'kpWa',
  sender: 'hcaPebb',
  lines: { value: ['HLT'], source: 'HCA-4.12 PEBB codes' },
  plans: [
    plan('EDIGAMI-KPWA-CLASSIC', 'Kaiser WA Classic', 'C'),
    plan('EDIGAMI-KPWA-VALUE', 'Kaiser WA Value', 'CV'),
    plan('EDIGAMI-KPWA-CDHP', 'Kaiser WA CDHP', 'CHSA'),
    plan('EDIGAMI-KPWA-MEDICARE', 'Kaiser WA Medicare', 'CMED', true),
    plan('EDIGAMI-KPWA-CLASSIC-SH', 'Kaiser WA Classic SmartHealth', 'CW'),
    plan('EDIGAMI-KPWA-VALUE-SH', 'Kaiser WA Value SmartHealth', 'CVW'),
    plan('EDIGAMI-KPWA-CDHP-SH', 'Kaiser WA CDHP SmartHealth', 'CHSW'),
    plan('EDIGAMI-KPWA-SOUND-CHOICE', 'Kaiser WA Sound Choice', 'C1'),
    plan(
      'EDIGAMI-KPWA-SOUND-CHOICE-SH',
      'Kaiser WA Sound Choice SmartHealth',
      'C1W',
    ),
  ],
  values: {
    receiverId: { value: kpWaId, source: 'HCA-4.12 #11 (placeholder)' },
    groupReceiverCode: { value: kpWaId, source: 'HCA-4.12 #23 (placeholder)' },
    payerId: { value: kpWaId, source: 'HCA-4.12 #64 (placeholder)' },
  },
};
