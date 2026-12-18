// `bciGroup`: an employer group sending enrollment to Blue Cross of Idaho.
// The Level 3 authority is the Blue Cross of Idaho 834 companion guide v1.3
// (January 2016), written for the employers and partners who send to BCI;
// `BCI-1.3 p.N` cites page N as its footer numbers it. The guide names no
// group, so this one is made up.
//
// Every ID is a placeholder (RFC 00002, decision 14): the group is
// `EDIGAMI-BCI-GRP`.
//
// Where this profile departs from the guide on purpose:
// - ISA05 and ISA07 stay `ZZ` from the base profile. The guide says `30`
//   (federal tax ID) at BCI-1.3 p.5, but placeholder IDs aren't tax IDs.
// - 1000A N104 is the placeholder, not the group's federal tax ID (p.8).
// - REF*1L is a placeholder, not the 8-digit group number BCI supplies
//   (p.11).
import type { SenderProfile } from './profile.ts';

/** The group's federal tax ID, replaced with a placeholder. */
const groupId = 'EDIGAMI-BCI-GRP';

/** A made-up employer group sending to Blue Cross of Idaho. */
export const bciGroup: SenderProfile<'bciGroup'> = {
  kind: 'sender',
  name: 'bciGroup',
  authority: 'Blue Cross of Idaho 834 companion guide v1.3 (January 2016)',
  values: {
    senderId: { value: groupId, source: 'BCI-1.3 p.5 (placeholder)' },
    groupSenderCode: { value: groupId, source: 'BCI-1.3 p.6 (placeholder)' },
    sponsorIdQualifier: { value: 'FI', source: 'BCI-1.3 p.8' },
    sponsorId: { value: groupId, source: 'BCI-1.3 p.8 (placeholder)' },
    groupNumber: {
      value: 'EDIGAMI-BCI-GROUP',
      source: 'BCI-1.3 p.11 (placeholder)',
    },
    employmentStatus: { value: 'FT', source: 'BCI-1.3 p.10' },
  },
};
