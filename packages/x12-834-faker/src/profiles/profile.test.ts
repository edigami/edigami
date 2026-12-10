import { describe, expect, it } from 'vitest';
import { addSubscriberAloneModel } from '../sample-model.ts';
import { addSubscriberAlone } from '../scenarios/add-subscriber-alone.ts';
import { base } from './base.ts';
import { hcaPebb } from './hca-pebb.ts';
import {
  type ProfileKey,
  type ReceiverProfile,
  resolveProfile,
  type SenderProfile,
} from './profile.ts';
import { ump } from './ump.ts';

// Test-only layers, so each precedence level is checked on its own.
const sender: SenderProfile<'testSender'> = {
  kind: 'sender',
  name: 'testSender',
  authority: 'test',
  values: {
    senderId: { value: 'EDIGAMI-S', source: 'sender #1' },
    payerName: { value: 'FROM SENDER', source: 'sender #2' },
    employmentStatus: { value: 'AC', source: 'sender #3' },
  },
};
const receiver: ReceiverProfile<'testSender'> = {
  kind: 'receiver',
  name: 'testReceiver',
  sender: 'testSender',
  lines: { value: ['DEN'], source: 'receiver #0' },
  plans: [],
  values: {
    payerName: { value: 'FROM RECEIVER', source: 'receiver #1' },
    employmentStatus: { value: 'PT', source: 'receiver #2' },
  },
};

describe('resolveProfile', () => {
  it('takes every value from base when no other layer sets it', () => {
    const empty = { ...sender, values: {} };
    const resolved = resolveProfile({
      base,
      sender: empty,
      receiver: { ...receiver, values: {} },
    });
    for (const key of Object.keys(base.values) as ProfileKey[]) {
      expect(resolved.values[key]).toBe(base.values[key].value);
      expect(resolved.provenance[key]).toEqual({
        layer: 'base',
        profile: 'base',
        source: base.values[key].source,
      });
    }
  });

  it('sender beats base', () => {
    const resolved = resolveProfile({ base, sender, receiver });
    expect(resolved.values.senderId).toBe('EDIGAMI-S');
    expect(resolved.provenance.senderId).toEqual({
      layer: 'sender',
      profile: 'testSender',
      source: 'sender #1',
    });
  });

  it('receiver beats sender', () => {
    const resolved = resolveProfile({ base, sender, receiver });
    expect(resolved.values.payerName).toBe('FROM RECEIVER');
    expect(resolved.provenance.payerName).toEqual({
      layer: 'receiver',
      profile: 'testReceiver',
      source: 'receiver #1',
    });
  });

  it('a scenario override beats receiver', () => {
    const resolved = resolveProfile({
      base,
      sender,
      receiver,
      overrides: { employmentStatus: 'FT', usage: 'P' },
    });
    expect(resolved.values.employmentStatus).toBe('FT');
    expect(resolved.values.usage).toBe('P');
    expect(resolved.provenance.employmentStatus).toEqual({
      layer: 'scenario',
      profile: 'scenario',
      source: 'scenario override',
    });
  });

  it('refuses a receiver that belongs to another sender', () => {
    expect(() =>
      resolveProfile({
        base,
        sender: hcaPebb as SenderProfile,
        receiver: receiver as ReceiverProfile,
      }),
    ).toThrow(
      "receiver profile 'testReceiver' belongs to sender 'testSender', not 'hcaPebb'",
    );
  });

  it('refuses the same mismatch at compile time', () => {
    // @ts-expect-error: `receiver` is typed to `testSender`, not `hcaPebb`.
    expect(() => resolveProfile({ base, sender: hcaPebb, receiver })).toThrow();
  });

  it('leaves its inputs alone', () => {
    const before = JSON.stringify([base, sender, receiver]);
    resolveProfile({ base, sender, receiver, overrides: { usage: 'P' } });
    expect(JSON.stringify([base, sender, receiver])).toBe(before);
  });
});

describe('hcaPebb with ump', () => {
  const resolved = resolveProfile({ base, sender: hcaPebb, receiver: ump });

  it('resolves to these values', () => {
    expect(resolved.values).toStrictEqual({
      senderQualifier: 'ZZ',
      senderId: 'EDIGAMI-HCA',
      receiverQualifier: 'ZZ',
      receiverId: 'EDIGAMI-UMP',
      usage: 'T',
      groupSenderCode: 'EDIGAMI-HCA',
      groupReceiverCode: 'EDIGAMI-UMP',
      sponsorName: 'EDIGAMI TEST SPONSOR',
      sponsorIdQualifier: 'FI',
      sponsorId: 'EDIGAMI-HCA',
      payerName: 'EDIGAMI TEST PAYER',
      payerIdQualifier: 'FI',
      payerId: 'EDIGAMI-UMP',
      groupNumber: 'EDIGAMI-GROUP-1',
      employmentStatus: 'AC',
    });
  });

  // The step 8 fixture predates the profiles. Every value in it matches them
  // except INS08: the fixture has `FT`, and the guide says `AC`
  // (HCA-4.12 #75), so the scenario pins `FT` as a scenario override.
  it('matches the step 8 fixture except INS08, which the scenario pins', () => {
    const model = addSubscriberAloneModel;
    const member = model.members[0];
    expect({
      ...model.interchange,
      sponsorName: model.sponsor.name,
      sponsorIdQualifier: model.sponsor.idQualifier,
      sponsorId: model.sponsor.id,
      payerName: model.payer.name,
      payerIdQualifier: model.payer.idQualifier,
      payerId: model.payer.id,
      groupNumber: member?.groupNumber,
      employmentStatus: 'AC',
    }).toStrictEqual(resolved.values);
    expect(member?.employmentStatus).toBe('FT');
    expect(addSubscriberAlone.profiles.overrides).toStrictEqual({
      employmentStatus: 'FT',
    });
    expect(ump.plans.map((p) => p.code)).toContain(member?.coverages[0]?.plan);
  });

  it('cites the HCA guide for every sender and receiver value', () => {
    for (const profile of [hcaPebb, ump]) {
      for (const cited of Object.values(profile.values)) {
        expect(cited.source).toMatch(/^HCA-4\.12 #\d+/);
      }
    }
    expect(ump.lines.source).toMatch(/^HCA-4\.12 /);
    for (const plan of ump.plans) {
      expect(plan.source).toMatch(/^HCA-4\.12 /);
    }
  });

  it('declares ump as health only', () => {
    expect(ump.lines.value).toEqual(['HLT']);
    expect(ump.plans.every((p) => p.line === 'HLT')).toBe(true);
  });
});

describe('every profile', () => {
  const profiles = [base, hcaPebb, ump];
  const idKeys: readonly ProfileKey[] = [
    'senderId',
    'receiverId',
    'groupSenderCode',
    'groupReceiverCode',
    'sponsorId',
    'payerId',
    'groupNumber',
  ];

  it('uses placeholder IDs, never real ones (RFC 00002, decision 14)', () => {
    for (const profile of profiles) {
      for (const key of idKeys) {
        const cited = profile.values[key];
        if (cited !== undefined) {
          expect(cited.value, `${profile.name}.${key}`).toMatch(/^EDIGAMI-/);
        }
      }
    }
    for (const plan of ump.plans) {
      expect(plan.code).toMatch(/^EDIGAMI-/);
    }
  });

  // A tax ID is 9 digits; citations and names must not carry one.
  it('has no 9-digit number anywhere', () => {
    expect(JSON.stringify(profiles)).not.toMatch(/\d{9}/);
  });
});
