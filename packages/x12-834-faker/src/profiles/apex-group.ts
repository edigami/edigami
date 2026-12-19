// `apexGroup`: an employer group sending enrollment to Apex Health
// Solutions. The Level 3 authority is the Apex Health Solutions 834
// companion guide v1.1 (February 2024), written for the sponsors who send to
// Apex; `APEX-1.1 p.N` cites page N of the PDF. Its footers print "Page of"
// with no number, and its table of contents uses the same numbers as the
// PDF. The guide names no group, so this one is made up.
//
// Every ID is a placeholder (RFC 00002, decision 14): the group is
// `EDIGAMI-APEX-GRP`.
//
// Where this profile departs from the guide on purpose:
// - ISA and GS IDs stay the base profile's placeholders: the guide has no
//   rows for the envelope.
// - 1000A N102 stays the base profile's placeholder name, and N104 is the
//   placeholder, not the group's federal tax ID (p.8).
// - REF*1L is a placeholder, not the division number Apex assigns (p.9).
// - INS08 stays the base profile's `FT`: the guide has no row for it.
import type { SenderProfile } from './profile.ts';

/** The group's federal tax ID, replaced with a placeholder. */
const groupId = 'EDIGAMI-APEX-GRP';

/** A made-up employer group sending to Apex Health Solutions. */
export const apexGroup: SenderProfile<'apexGroup'> = {
  kind: 'sender',
  name: 'apexGroup',
  authority: 'Apex Health Solutions 834 companion guide v1.1 (February 2024)',
  values: {
    sponsorIdQualifier: { value: 'FI', source: 'APEX-1.1 p.8' },
    sponsorId: { value: groupId, source: 'APEX-1.1 p.8 (placeholder)' },
    groupNumber: {
      value: 'EDIGAMI-APEX-DIVISION',
      source: 'APEX-1.1 p.9 (placeholder)',
    },
  },
};
