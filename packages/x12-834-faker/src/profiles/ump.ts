// `ump`: the Uniform Medical Plan, a health carrier receiving `hcaPebb`
// enrollment: IDs, line of business and plans, each cited to the HCA
// PEBB/SEBB 834 companion guide v4.12. `HCA-4.12 #N` is row N of the guide's
// SORT column; `HCA-4.12 PEBB codes` is its PEBB Codes Description sheet.
//
// The carrier's real tax ID never appears here: UMP is `EDIGAMI-UMP` (RFC
// 00002, decision 14). The plan codes are placeholders too, like the other
// carriers'; each plan's source gives the guide's HD04 code. Classic is
// first, so it stays the default plan (builder.ts, `addCoverage`) and the
// committed fixtures keep their bytes.
//
// Regence administers UMP. The guide names Regence where UMP's file differs,
// and its sample Regence file is addressed to UMP: `UNIFORM MEDICAL ALL
// PLANS`, with UMP's tax ID and the policy number the plan sheet lists next
// to UMP's plans. So what the guide sends to Regence goes to `ump`: the
// signature date (DTP*300, HCA-4.12 #202), Medicare Part D (loop 2700,
// #212–239) and the master policy number (REF*38, #45, a placeholder like
// the other carriers').
//
// The CDHP plans (`UHSA`, `UHSW`) are what a dental file's HSA/CDHP flag
// (REF*17, `Coverage.familyHsa`) is about. HCA sends that flag to the
// dental carrier, not to UMP (HCA-4.12 #207).
import type { Plan, ReceiverProfile } from './profile.ts';

/** UMP's federal tax ID, replaced with a placeholder. */
const umpId = 'EDIGAMI-UMP';

/** One UMP health plan, cited to its HD04 code in the guide. */
const plan = (code: string, name: string, hd04: string): Plan => ({
  code,
  line: 'HLT',
  name,
  source: `HCA-4.12 PEBB codes: ${hd04} (placeholder)`,
});

/** The Uniform Medical Plan, receiving from `hcaPebb`. Health only. */
export const ump: ReceiverProfile<'hcaPebb'> = {
  kind: 'receiver',
  name: 'ump',
  sender: 'hcaPebb',
  lines: { value: ['HLT'], source: 'HCA-4.12 PEBB codes' },
  plans: [
    plan('EDIGAMI-UMP-CLASSIC', 'UMP Classic', 'U'),
    plan('EDIGAMI-UMP-CDHP', 'UMP CDHP', 'UHSA'),
    plan('EDIGAMI-UMP-SELECT', 'UMP Select', 'US'),
    plan('EDIGAMI-UMP-CLASSIC-SH', 'UMP Classic SmartHealth', 'UW'),
    plan('EDIGAMI-UMP-CDHP-SH', 'UMP CDHP SmartHealth', 'UHSW'),
    plan('EDIGAMI-UMP-SELECT-SH', 'UMP Select SmartHealth', 'USW'),
    plan('EDIGAMI-UMP-PLUS-UWM', 'UMP Plus UW Medicine ACN', 'U1'),
    plan(
      'EDIGAMI-UMP-PLUS-UWM-SH',
      'UMP Plus UW Medicine ACN SmartHealth',
      'U1W',
    ),
    plan(
      'EDIGAMI-UMP-PLUS-PSHVN',
      'UMP Plus Puget Sound High Value Network',
      'U2',
    ),
    plan(
      'EDIGAMI-UMP-PLUS-PSHVN-SH',
      'UMP Plus Puget Sound High Value Network SmartHealth',
      'U2W',
    ),
  ],
  values: {
    receiverId: { value: umpId, source: 'HCA-4.12 #11 (placeholder)' },
    groupReceiverCode: { value: umpId, source: 'HCA-4.12 #23 (placeholder)' },
    payerId: { value: umpId, source: 'HCA-4.12 #64 (placeholder)' },
    masterPolicyNumber: {
      value: 'EDIGAMI-UMP-POLICY',
      source: 'HCA-4.12 #45 (placeholder)',
    },
  },
};
