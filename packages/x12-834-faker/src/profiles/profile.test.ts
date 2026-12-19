import { describe, expect, it } from 'vitest';
import { addSubscriberAloneUmpModel } from '../sample-model.ts';
import { addSubscriberAlone } from '../scenarios/add-subscriber-alone.ts';
import { apex } from './apex.ts';
import { apexGroup } from './apex-group.ts';
import { base } from './base.ts';
import { bci } from './bci.ts';
import { bciGroup } from './bci-group.ts';
import { davisVision } from './davis-vision.ts';
import { deltaCare } from './delta-care.ts';
import { eyeMed } from './eye-med.ts';
import { hcaPebb } from './hca-pebb.ts';
import { ihcp } from './ihcp.ts';
import { ihcpHip } from './ihcp-hip.ts';
import { receivers, senders } from './index.ts';
import { kpNw } from './kp-nw.ts';
import { kpWa } from './kp-wa.ts';
import { metLifeVision } from './met-life-vision.ts';
import { premera } from './premera.ts';
import {
  type ProfileKey,
  policyNumberFor,
  type ReceiverProfile,
  resolveProfile,
  type SenderProfile,
} from './profile.ts';
import { udp } from './udp.ts';
import { uhcMedicare } from './uhc-medicare.ts';
import { ump } from './ump.ts';
import { wahbe } from './wahbe.ts';
import { wahbeHealth } from './wahbe-health.ts';
import { willamette } from './willamette.ts';

/** The carriers that receive from `hcaPebb`. */
const hcaReceivers = receivers.filter((r) => r.sender === 'hcaPebb');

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

  it('pins a value to undefined when the key is present', () => {
    const withPolicy: ReceiverProfile<'testSender'> = {
      ...receiver,
      values: {
        ...receiver.values,
        masterPolicyNumber: { value: 'EDIGAMI-POLICY', source: 'test' },
      },
    };
    const pinned = resolveProfile({
      base,
      sender,
      receiver: withPolicy,
      overrides: { masterPolicyNumber: undefined },
    });
    expect(pinned.values.masterPolicyNumber).toBeUndefined();
    expect(pinned.provenance.masterPolicyNumber.layer).toBe('scenario');
    expect(
      resolveProfile({ base, sender, receiver: withPolicy }).values
        .masterPolicyNumber,
    ).toBe('EDIGAMI-POLICY');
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
      masterPolicyNumber: 'EDIGAMI-UMP-POLICY',
    });
  });

  // The step 8 fixture predates the profiles. Every value in it matches them
  // except INS08: the fixture has `FT`, and the guide says `AC`
  // (HCA-4.12 #75), so the scenario pins `FT` as a scenario override.
  it('matches the step 8 fixture except INS08, which the scenario pins', () => {
    const model = addSubscriberAloneUmpModel;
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
      masterPolicyNumber: model.header.policyNumber,
    }).toStrictEqual(resolved.values);
    expect(member?.employmentStatus).toBe('FT');
    expect(addSubscriberAlone.profiles.overrides).toStrictEqual({
      employmentStatus: 'FT',
    });
    expect(ump.plans.map((p) => p.code)).toContain(member?.coverages[0]?.plan);
  });

  it('declares ump as health only', () => {
    expect(ump.lines.value).toEqual(['HLT']);
    expect(ump.plans.every((p) => p.line === 'HLT')).toBe(true);
  });
});

describe('the hcaPebb carriers', () => {
  it('registers the thin slice carriers first, then the later ones', () => {
    expect(hcaReceivers).toStrictEqual([
      ump,
      deltaCare,
      eyeMed,
      udp,
      willamette,
      davisVision,
      metLifeVision,
      kpWa,
      kpNw,
      premera,
      uhcMedicare,
    ]);
    expect(hcaReceivers.map((r) => r.lines.value)).toStrictEqual([
      ['HLT'],
      ['DEN'],
      ['VIS'],
      ['DEN'],
      ['DEN'],
      ['VIS'],
      ['VIS'],
      ['HLT'],
      ['HLT'],
      ['HLT'],
      ['HLT'],
    ]);
  });

  it.each(hcaReceivers.map((r) => [r.name, r] as const))(
    '%s belongs to hcaPebb and offers plans only in its lines',
    (_, r) => {
      expect(r.sender).toBe('hcaPebb');
      expect(r.plans.length).toBeGreaterThan(0);
      for (const plan of r.plans) {
        expect(r.lines.value).toContain(plan.line);
      }
    },
  );

  it.each(hcaReceivers.map((r) => [r.name, r] as const))(
    '%s resolves its own IDs on top of hcaPebb',
    (_, r) => {
      const resolved = resolveProfile({
        base,
        sender: hcaPebb as SenderProfile,
        receiver: r,
      });
      const id = r.values.receiverId?.value;
      expect(id).toMatch(/^EDIGAMI-/);
      expect(resolved.values.receiverId).toBe(id);
      expect(resolved.values.groupReceiverCode).toBe(id);
      expect(resolved.values.payerId).toBe(id);
      expect(resolved.values.senderId).toBe('EDIGAMI-HCA');
    },
  );

  // The guide's HD04 code for each plan, in the order of the PEBB Codes sheet.
  it.each([
    [
      'ump',
      ump,
      ['U', 'UHSA', 'US', 'UW', 'UHSW', 'USW', 'U1', 'U1W', 'U2', 'U2W'],
    ],
    [
      'kpWa',
      kpWa,
      ['C', 'CV', 'CHSA', 'CMED', 'CW', 'CVW', 'CHSW', 'C1', 'C1W'],
    ],
    ['kpNw', kpNw, ['D', 'DHSA', 'DW', 'DHSW']],
    ['premera', premera, ['F', 'G']],
    ['uhcMedicare', uhcMedicare, ['MB', 'MC']],
  ] as const)('%s offers every plan the sheet lists for it', (_, r, codes) => {
    expect(r.plans.map((p) => p.source)).toStrictEqual(
      codes.map((c) => `HCA-4.12 PEBB codes: ${c} (placeholder)`),
    );
    expect(new Set(r.plans.map((p) => p.code)).size).toBe(codes.length);
    for (const plan of r.plans) {
      expect(plan.line).toBe('HLT');
      expect(plan.code.length).toBeLessThanOrEqual(50);
    }
  });

  // The plans the PEBB Codes sheet names as Medicare plans, and no others.
  it('marks only the Medicare plans as for Medicare members', () => {
    const marked = hcaReceivers.flatMap((r) =>
      r.plans.filter((p) => p.medicare === true).map((p) => p.code),
    );
    expect(marked).toStrictEqual([
      'EDIGAMI-KPWA-MEDICARE',
      'EDIGAMI-PREMERA-PLAN-F',
      'EDIGAMI-PREMERA-PLAN-G',
      'EDIGAMI-UHC-MAPD-BALANCE',
      'EDIGAMI-UHC-MAPD-COMPLETE',
    ]);
  });

  it('cites the HCA guide for every sender and receiver value', () => {
    for (const profile of [hcaPebb, ...hcaReceivers]) {
      for (const cited of Object.values(profile.values)) {
        expect(cited.source).toMatch(/^HCA-4\.12 #\d+/);
      }
    }
    for (const r of hcaReceivers) {
      expect(r.lines.source).toMatch(/^HCA-4\.12 /);
      for (const plan of r.plans) {
        expect(plan.source).toMatch(/^HCA-4\.12 /);
      }
    }
  });
});

describe('the wahbe carriers', () => {
  it('registers wahbeHealth after the hcaPebb carriers', () => {
    expect(receivers.filter((r) => r.sender === 'wahbe')).toStrictEqual([
      wahbeHealth,
    ]);
    expect(receivers.indexOf(wahbeHealth)).toBe(
      receivers.filter((r) => r.sender === 'hcaPebb').length,
    );
  });

  it("resolves wahbeHealth's own IDs on top of wahbe", () => {
    const resolved = resolveProfile({
      base,
      sender: wahbe,
      receiver: wahbeHealth,
    });
    expect(resolved.values).toMatchObject({
      senderId: 'EDIGAMI-WAHBE',
      receiverId: 'EDIGAMI-WA-HLTH',
      groupReceiverCode: 'EDIGAMI-WA-HLTH',
      sponsorIdQualifier: '94',
      payerIdQualifier: 'FI',
      payerId: 'EDIGAMI-WA-HLTH',
      masterPolicyNumber: 'EDIGAMI-WA-HLTH-PLAN',
    });
  });

  it('refuses a wahbe carrier on top of hcaPebb', () => {
    expect(() =>
      resolveProfile({
        base,
        sender: hcaPebb as SenderProfile,
        receiver: wahbeHealth,
      }),
    ).toThrow();
  });

  it('cites the WAHBE guide for every sender and receiver value', () => {
    for (const profile of [wahbe, wahbeHealth]) {
      for (const cited of Object.values(profile.values)) {
        expect(cited.source).toMatch(/^WAHBE-2025 pp?\.\d+/);
      }
    }
    expect(wahbeHealth.lines.source).toMatch(/^WAHBE-2025 p\.\d+/);
    for (const plan of wahbeHealth.plans) {
      expect(plan.line).toBe('HLT');
      expect(plan.source).toMatch(/^WAHBE-2025 p\.\d+/);
    }
  });
});

describe('the ihcp carriers', () => {
  it('registers ihcp after wahbe, and ihcpHip after the wahbe carriers', () => {
    expect(senders.indexOf(ihcp)).toBe(senders.indexOf(wahbe) + 1);
    expect(receivers.filter((r) => r.sender === 'ihcp')).toStrictEqual([
      ihcpHip,
    ]);
    expect(receivers.indexOf(ihcpHip)).toBe(receivers.indexOf(wahbeHealth) + 1);
  });

  it("resolves ihcpHip's own IDs on top of ihcp", () => {
    const resolved = resolveProfile({ base, sender: ihcp, receiver: ihcpHip });
    expect(resolved.values).toMatchObject({
      senderId: 'EDIGAMI-IHCP',
      receiverId: 'EDIGAMI-IN-HIP',
      groupReceiverCode: 'EDIGAMI-IN-HIP',
      sponsorId: 'EDIGAMI-IHCP',
      employmentStatus: 'FT',
      masterPolicyNumber: 'EDIGAMI-IN-HIP-A',
    });
  });

  it('refuses an ihcp carrier on top of wahbe', () => {
    expect(() =>
      resolveProfile({
        base,
        sender: wahbe as SenderProfile,
        receiver: ihcpHip,
      }),
    ).toThrow();
  });

  it('cites the IHCP guide for every sender and receiver value', () => {
    for (const profile of [ihcp, ihcpHip]) {
      for (const cited of Object.values(profile.values)) {
        expect(cited.source).toMatch(/^IHCP-6\.8 p\.\d+/);
      }
    }
    expect(ihcpHip.lines.source).toMatch(/^IHCP-6\.8 p\.\d+/);
    for (const plan of ihcpHip.plans) {
      expect(plan.line).toBe('HLT');
      expect(plan.source).toMatch(/^IHCP-6\.8 p\.\d+/);
    }
  });
});

describe('the bciGroup carriers', () => {
  it('registers bciGroup after ihcp, and bci after ihcpHip', () => {
    expect(senders.indexOf(bciGroup)).toBe(senders.indexOf(ihcp) + 1);
    expect(receivers.filter((r) => r.sender === 'bciGroup')).toStrictEqual([
      bci,
    ]);
    expect(receivers.indexOf(bci)).toBe(receivers.indexOf(ihcpHip) + 1);
  });

  it("resolves bci's own IDs on top of bciGroup", () => {
    const resolved = resolveProfile({ base, sender: bciGroup, receiver: bci });
    expect(resolved.values).toMatchObject({
      senderQualifier: 'ZZ',
      senderId: 'EDIGAMI-BCI-GRP',
      receiverId: 'EDIGAMI-BCI',
      groupSenderCode: 'EDIGAMI-BCI-GRP',
      groupReceiverCode: 'EDIGAMI-BCI',
      sponsorIdQualifier: 'FI',
      sponsorId: 'EDIGAMI-BCI-GRP',
      payerName: 'EDIGAMI TEST PAYER',
      payerIdQualifier: 'FI',
      payerId: 'EDIGAMI-BCI',
      groupNumber: 'EDIGAMI-BCI-GROUP',
      employmentStatus: 'FT',
      masterPolicyNumber: undefined,
    });
  });

  it('refuses bci on top of another sender', () => {
    expect(() =>
      resolveProfile({ base, sender: ihcp as SenderProfile, receiver: bci }),
    ).toThrow();
  });

  it('cites the BCI guide for every sender and receiver value', () => {
    for (const profile of [bciGroup, bci]) {
      for (const cited of Object.values(profile.values)) {
        expect(cited.source).toMatch(/^BCI-1\.3 p\.\d+/);
      }
    }
    expect(bci.lines.source).toMatch(/^BCI-1\.3 p\.\d+/);
    for (const plan of bci.plans) {
      expect(plan.line).toBe('HLT');
      expect(plan.source).toMatch(/^BCI-1\.3 p\.\d+/);
    }
  });
});

describe('the apexGroup carriers', () => {
  it('registers apexGroup last, and apex last', () => {
    expect(senders.at(-1)).toBe(apexGroup);
    expect(receivers.filter((r) => r.sender === 'apexGroup')).toStrictEqual([
      apex,
    ]);
    expect(receivers.at(-1)).toBe(apex);
  });

  it("resolves apex's own IDs on top of apexGroup", () => {
    const resolved = resolveProfile({
      base,
      sender: apexGroup,
      receiver: apex,
    });
    expect(resolved.values).toMatchObject({
      senderQualifier: 'ZZ',
      senderId: 'EDIGAMI-SENDER',
      receiverId: 'EDIGAMI-RCVR',
      groupSenderCode: 'EDIGAMI-SENDER',
      groupReceiverCode: 'EDIGAMI-RCVR',
      sponsorName: 'EDIGAMI TEST SPONSOR',
      sponsorIdQualifier: 'FI',
      sponsorId: 'EDIGAMI-APEX-GRP',
      payerName: 'EDIGAMI TEST PAYER',
      payerIdQualifier: 'FI',
      payerId: 'EDIGAMI-APEX',
      groupNumber: 'EDIGAMI-APEX-DIVISION',
      employmentStatus: 'FT',
      masterPolicyNumber: 'EDIGAMI-APEX-GROUP',
    });
  });

  it('refuses apex on top of another sender', () => {
    expect(() =>
      resolveProfile({
        base,
        sender: bciGroup as SenderProfile,
        receiver: apex,
      }),
    ).toThrow();
  });

  it('cites the Apex guide for every sender and receiver value', () => {
    for (const profile of [apexGroup, apex]) {
      for (const cited of Object.values(profile.values)) {
        expect(cited.source).toMatch(/^APEX-1\.1 p\.\d+/);
      }
    }
    expect(apex.lines.source).toMatch(/^APEX-1\.1 p\.\d+/);
    for (const plan of apex.plans) {
      expect(plan.line).toBe('DEN');
      expect(plan.source).toMatch(/^APEX-1\.1 p\.\d+/);
    }
  });
});

describe('policyNumberFor', () => {
  it('gives one number to every kind of file', () => {
    expect(policyNumberFor('EDIGAMI-DELTA-POLICY', '2')).toBe(
      'EDIGAMI-DELTA-POLICY',
    );
    expect(policyNumberFor('EDIGAMI-DELTA-POLICY', '4')).toBe(
      'EDIGAMI-DELTA-POLICY',
    );
    expect(policyNumberFor(undefined, '4')).toBeUndefined();
  });

  it('picks the number for the kind of file', () => {
    const byFile = { changes: 'EDIGAMI-CHG', fullFile: 'EDIGAMI-AUD' };
    expect(policyNumberFor(byFile, '2')).toBe('EDIGAMI-CHG');
    expect(policyNumberFor(byFile, '4')).toBe('EDIGAMI-AUD');
  });
});

describe('every profile', () => {
  const profiles = [base, ...senders, ...receivers];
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
    for (const plan of receivers.flatMap((r) => r.plans)) {
      expect(plan.code).toMatch(/^EDIGAMI-/);
    }
  });

  // ISA05-08 are fixed width; GS02-03 hold 2 to 15 characters.
  it('fits every envelope ID in its X12 element', () => {
    const widths: Partial<Record<ProfileKey, readonly [number, number]>> = {
      senderQualifier: [2, 2],
      senderId: [1, 15],
      receiverQualifier: [2, 2],
      receiverId: [1, 15],
      groupSenderCode: [2, 15],
      groupReceiverCode: [2, 15],
    };
    for (const profile of profiles) {
      for (const [key, [min, max]] of Object.entries(widths)) {
        const cited = profile.values[key as ProfileKey];
        if (cited !== undefined) {
          const length = String(cited.value).length;
          expect(length, `${profile.name}.${key}`).toBeGreaterThanOrEqual(min);
          expect(length, `${profile.name}.${key}`).toBeLessThanOrEqual(max);
        }
      }
    }
  });

  // A tax ID is 9 digits; citations and names must not carry one.
  it('has no 9-digit number anywhere', () => {
    expect(JSON.stringify(profiles)).not.toMatch(/\d{9}/);
  });
});
