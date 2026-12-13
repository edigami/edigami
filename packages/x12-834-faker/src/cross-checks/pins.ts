// Every profile value a cross-check pins (RFC 00002, decision 10C). A
// cross-check pins all of them, so its bytes don't move when a profile
// changes: a profile change shows up in the generated fixtures, not here.
import type { ProfileValues } from '../profiles/profile.ts';

/**
 * Every profile value for a file from HCA (`EDIGAMI-HCA`) to the carrier
 * `carrierId`, as the hand-written files spell them. `masterPolicyNumber`
 * is REF*38, for a carrier that gets one.
 */
export function pinnedValues(
  carrierId: string,
  masterPolicyNumber?: string,
): ProfileValues {
  return {
    senderQualifier: 'ZZ',
    senderId: 'EDIGAMI-HCA',
    receiverQualifier: 'ZZ',
    receiverId: carrierId,
    usage: 'T',
    groupSenderCode: 'EDIGAMI-HCA',
    groupReceiverCode: carrierId,
    sponsorName: 'EDIGAMI TEST SPONSOR',
    sponsorIdQualifier: 'FI',
    sponsorId: 'EDIGAMI-HCA',
    payerName: 'EDIGAMI TEST PAYER',
    payerIdQualifier: 'FI',
    payerId: carrierId,
    groupNumber: 'EDIGAMI-GROUP-1',
    employmentStatus: 'AC',
    masterPolicyNumber,
  };
}
