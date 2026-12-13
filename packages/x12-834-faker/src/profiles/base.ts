// The base profile: TR3 structure and edigami's placeholders, with nothing
// specific to a sender. It sets every value, so stacking sender and receiver
// profiles on top never leaves one unset.
//
// IDs are placeholders (RFC 00002, decision 14), at most 15 characters so
// they fit ISA06/ISA08 and GS02/GS03. They aren't tax IDs, so the qualifiers
// are `ZZ` (mutually defined) rather than `30` (federal tax ID).
// The TR3 isn't purchased, so its code values are cited as inferred: pyx12
// accepts each of them.
import type { BaseProfile } from './profile.ts';

const placeholder = 'edigami placeholder (RFC 00002, decision 14)';

/** The bottom layer under every sender and receiver profile. */
export const base: BaseProfile = {
  kind: 'base',
  name: 'base',
  values: {
    senderQualifier: {
      value: 'ZZ',
      source:
        'TR3 (inferred): ZZ mutually defined; placeholder IDs are not tax IDs',
    },
    senderId: { value: 'EDIGAMI-SENDER', source: placeholder },
    receiverQualifier: {
      value: 'ZZ',
      source:
        'TR3 (inferred): ZZ mutually defined; placeholder IDs are not tax IDs',
    },
    receiverId: { value: 'EDIGAMI-RCVR', source: placeholder },
    usage: { value: 'T', source: 'edigami: every fixture is test data' },
    groupSenderCode: { value: 'EDIGAMI-SENDER', source: placeholder },
    groupReceiverCode: { value: 'EDIGAMI-RCVR', source: placeholder },
    sponsorName: { value: 'EDIGAMI TEST SPONSOR', source: placeholder },
    sponsorIdQualifier: {
      value: 'FI',
      source: 'TR3 (inferred): FI federal taxpayer ID',
    },
    sponsorId: { value: 'EDIGAMI-SENDER', source: placeholder },
    payerName: { value: 'EDIGAMI TEST PAYER', source: placeholder },
    payerIdQualifier: {
      value: 'FI',
      source: 'TR3 (inferred): FI federal taxpayer ID',
    },
    payerId: { value: 'EDIGAMI-RCVR', source: placeholder },
    groupNumber: { value: 'EDIGAMI-GROUP-1', source: placeholder },
    employmentStatus: {
      value: 'FT',
      source: 'TR3 (inferred): FT full-time',
    },
    masterPolicyNumber: {
      value: undefined,
      source:
        'TR3 (inferred): REF*38 is situational; sent only to a carrier that has one',
    },
  },
};
