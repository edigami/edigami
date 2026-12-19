import { describe, expect, it } from 'vitest';
import {
  CoverageRefusedError,
  type DependentInput,
  type SubscriberInput,
  Transaction834Builder,
} from './builder.ts';
import { addMonths, compare, plainDate } from './dates.ts';
import { isSyntheticSsn, nameMaxLengths } from './identity.ts';
import type { Coverage, Member } from './model.ts';
import { davisVision } from './profiles/davis-vision.ts';
import { deltaCare } from './profiles/delta-care.ts';
import { eyeMed } from './profiles/eye-med.ts';
import { hcaPebb } from './profiles/hca-pebb.ts';
import { kpNw } from './profiles/kp-nw.ts';
import { kpWa } from './profiles/kp-wa.ts';
import { metLifeVision } from './profiles/met-life-vision.ts';
import { premera } from './profiles/premera.ts';
import type { ReceiverProfile, SenderProfile } from './profiles/profile.ts';
import { udp } from './profiles/udp.ts';
import { uhcMedicare } from './profiles/uhc-medicare.ts';
import { ump } from './profiles/ump.ts';
import { willamette } from './profiles/willamette.ts';
import { addSubscriberAloneUmpModel } from './sample-model.ts';
import { addSubscriberAlone } from './scenarios/add-subscriber-alone.ts';
import { addSubscriberSignatureDate } from './scenarios/add-subscriber-signature-date.ts';
import { apexAddSubscriber } from './scenarios/apex-add-subscriber.ts';
import { changeDependentDisability } from './scenarios/change-dependent-disability.ts';
import { changeSubscriberCobra } from './scenarios/change-subscriber-cobra.ts';
import { changeSubscriberRetire } from './scenarios/change-subscriber-retire.ts';
import { ihcpAddSubscriber } from './scenarios/ihcp-add-subscriber.ts';
import { terminateSpouseDeath } from './scenarios/terminate-spouse-death.ts';
import { wahbeAddSubscriber } from './scenarios/wahbe-add-subscriber.ts';

const file = {
  asOf: plainDate(2026, 12, 10),
  time: '0930',
  reference: 'EDIGAMI-0001',
  action: '2',
} as const;

const person = {
  maintenanceType: '021',
  maintenanceReason: '28',
  benefitStatus: 'A',
  subscriberId: '900010002',
  name: { last: 'TESTNAME', first: 'TESTBETA' },
  demographics: { birthDate: plainDate(1985, 6, 1), gender: 'M' },
} as const;

const health: Coverage = {
  maintenanceType: '021',
  insuranceLine: 'HLT',
  plan: 'EDIGAMI-UMP-CLASSIC',
  coverageLevel: 'EMP',
  start: plainDate(2027, 1, 1),
};

// A test-only carrier with two lines, to check that a plan must match its line.
const twoLines: ReceiverProfile<'hcaPebb'> = {
  ...ump,
  name: 'twoLines',
  lines: { value: ['HLT', 'DEN'], source: 'test' },
  plans: [
    ...ump.plans,
    { code: 'EDIGAMI-DEN-1', line: 'DEN', name: 'Dental', source: 'test' },
  ],
};

function builder(): Transaction834Builder<'hcaPebb'> {
  return new Transaction834Builder({ sender: hcaPebb, receiver: ump });
}

describe('Transaction834Builder', () => {
  it('builds "add a subscriber alone" exactly as step 8 wrote it by hand', () => {
    expect(addSubscriberAlone.build()).toStrictEqual(
      addSubscriberAloneUmpModel,
    );
  });

  it('fills the envelope, sponsor, payer, REF*1L and INS08 from the profiles', () => {
    const model = builder()
      .file(file)
      .addSubscriber(person, (m) => m.addCoverage(health))
      .build();
    expect(model.interchange).toStrictEqual({
      senderQualifier: 'ZZ',
      senderId: 'EDIGAMI-HCA',
      receiverQualifier: 'ZZ',
      receiverId: 'EDIGAMI-UMP',
      usage: 'T',
      groupSenderCode: 'EDIGAMI-HCA',
      groupReceiverCode: 'EDIGAMI-UMP',
    });
    expect(model.sponsor.id).toBe('EDIGAMI-HCA');
    expect(model.payer.id).toBe('EDIGAMI-UMP');
    expect(model.members[0]).toMatchObject({
      subscriber: true,
      relationship: '18',
      groupNumber: 'EDIGAMI-GROUP-1',
      employmentStatus: 'AC',
    });
  });

  it('lets a scenario override beat the profiles', () => {
    const b = new Transaction834Builder({
      sender: hcaPebb,
      receiver: ump,
      overrides: { usage: 'P', employmentStatus: 'FT' },
    });
    const model = b
      .file(file)
      .addSubscriber(person, (m) => m.addCoverage(health))
      .build();
    expect(model.interchange.usage).toBe('P');
    expect(model.members[0]?.employmentStatus).toBe('FT');
    expect(b.profile.provenance.usage.layer).toBe('scenario');
  });

  it('lets a subscriber set its own INS08 and REF*1L', () => {
    const model = builder()
      .file(file)
      .addSubscriber({
        ...person,
        employmentStatus: 'PT',
        groupNumber: 'EDIGAMI-GROUP-2',
      })
      .build();
    expect(model.members[0]?.employmentStatus).toBe('PT');
    expect(model.members[0]?.groupNumber).toBe('EDIGAMI-GROUP-2');
  });

  it('keeps members and coverages in the order they were added', () => {
    const later = { ...health, start: plainDate(2027, 2, 1) };
    const model = builder()
      .file(file)
      .addSubscriber(person, (m) => m.addCoverage(health).addCoverage(later))
      .addSubscriber({ ...person, subscriberId: '900010003' })
      .build();
    expect(model.members.map((m) => m.subscriberId)).toEqual([
      '900010002',
      '900010003',
    ]);
    expect(model.members[0]?.coverages.map((c) => c.start.month)).toEqual([
      1, 2,
    ]);
    expect(model.members[1]?.coverages).toEqual([]);
  });

  it('leaves out the SSN and address when they are null', () => {
    const member = builder()
      .file(file)
      .addSubscriber({ ...person, ssn: null, address: null })
      .build().members[0];
    expect(member).not.toHaveProperty('ssn');
    expect(member).not.toHaveProperty('address');
    expect(member?.subscriberId).toBe('900010002');
  });

  it('sends no mailing address unless one is given', () => {
    const member = builder().file(file).addSubscriber(person).build()
      .members[0];
    expect(member).not.toHaveProperty('mailingAddress');
  });

  it('copies a given mailing address and places it after 2100B', () => {
    const mailing = {
      lines: ['PO BOX 100'],
      city: 'OLYMPIA',
      state: 'WA',
      zip: '98501',
    } as const;
    const member = builder()
      .file(file)
      .addSubscriber({
        ...person,
        maintenanceType: '001',
        mailingAddress: mailing,
        incorrect: {},
      })
      .build().members[0];
    expect(member?.mailingAddress).toStrictEqual(mailing);
    expect(member?.mailingAddress).not.toBe(mailing);
    const keys = Object.keys(member ?? {});
    expect(keys.indexOf('incorrect')).toBeLessThan(
      keys.indexOf('mailingAddress'),
    );
    expect(keys.indexOf('mailingAddress')).toBeLessThan(
      keys.indexOf('coverages'),
    );
  });

  it('builds a model that survives a JSON round trip', () => {
    const model = builder()
      .file(file)
      .addSubscriber(person, (m) =>
        m.addCoverage({ ...health, end: plainDate(2027, 12, 31) }),
      )
      .build();
    expect(JSON.parse(JSON.stringify(model))).toStrictEqual(model);
  });

  it('returns new objects from each build()', () => {
    const b = builder()
      .file(file)
      .addSubscriber(person, (m) => m.addCoverage(health));
    const first = b.build();
    const second = b.build();
    expect(second).toStrictEqual(first);
    expect(second.members).not.toBe(first.members);
    expect(second.members[0]?.coverages).not.toBe(first.members[0]?.coverages);
  });

  it('refuses a line of business the receiver does not offer', () => {
    expect(() =>
      builder().addSubscriber(person, (m) =>
        m.addCoverage({ ...health, insuranceLine: 'DEN' }),
      ),
    ).toThrow("receiver 'ump' doesn't offer DEN (it offers HLT)");
  });

  it('adds brokers in the order given, after cleaning their text', () => {
    const model = builder()
      .file(file)
      .addBroker({ name: 'TÉST AGENCY', idQualifier: 'FI', id: 'EDIGAMI-A' })
      .addBroker({ name: 'TEST PERSON', idQualifier: '94', id: 'EDIGAMI-P' })
      .addSubscriber(person, (m) => m.addCoverage(health))
      .build();
    expect(model.brokers).toEqual([
      { name: 'TEST AGENCY', idQualifier: 'FI', id: 'EDIGAMI-A' },
      { name: 'TEST PERSON', idQualifier: '94', id: 'EDIGAMI-P' },
    ]);
    const plain = builder()
      .file(file)
      .addSubscriber(person, (m) => m.addCoverage(health))
      .build();
    expect(plain).not.toHaveProperty('brokers');
  });

  it("adds a broker's account, after cleaning its numbers", () => {
    const model = builder()
      .file(file)
      .addBroker({
        name: 'TEST AGENCY',
        idQualifier: 'FI',
        id: 'EDIGAMI-A',
        account: { number: 'EDIGAMI-ACCÓUNT', secondNumber: 'EDIGAMI-2' },
      })
      .addBroker({
        name: 'TEST PERSON',
        idQualifier: '94',
        id: 'EDIGAMI-P',
        account: { number: 'EDIGAMI-1' },
      })
      .addSubscriber(person, (m) => m.addCoverage(health))
      .build();
    expect(model.brokers?.map((b) => b.account)).toEqual([
      { number: 'EDIGAMI-ACCOUNT', secondNumber: 'EDIGAMI-2' },
      { number: 'EDIGAMI-1' },
    ]);
    expect(() =>
      builder().addBroker({
        name: 'TEST AGENCY',
        idQualifier: 'FI',
        id: 'EDIGAMI-A',
        account: { number: 'EDIGAMI-1', secondNumber: '✓' },
      }),
    ).toThrow('brokers[0].account.secondNumber (ACT06)');
  });

  it('refuses a second broker with the same N103', () => {
    const b = builder().addBroker({
      name: 'TEST AGENCY',
      idQualifier: 'FI',
      id: 'EDIGAMI-A',
    });
    expect(() =>
      b.addBroker({ name: 'TEST OTHER', idQualifier: 'FI', id: 'EDIGAMI-B' }),
    ).toThrow('brokers[1].idQualifier (N103) repeats "FI"');
    expect(() =>
      builder().addBroker({ name: 'TEST ✓', idQualifier: '94', id: 'X' }),
    ).toThrow('brokers[0].name (N102)');
  });

  it('checks the AMT amounts on a coverage', () => {
    expect(() =>
      builder().addSubscriber(person, (m) =>
        m.addCoverage({
          ...health,
          amounts: [{ qualifier: 'P3', amount: '20.505' }],
        }),
      ),
    ).toThrow('amounts[0].amount (AMT02) must be dollars');
    expect(() =>
      builder().addSubscriber(person, (m) =>
        m.addCoverage({
          ...health,
          amounts: [
            { qualifier: 'FK', amount: '1850' },
            { qualifier: 'FK', amount: '1900' },
          ],
        }),
      ),
    ).toThrow('amounts[1].qualifier (AMT01) repeats "FK"');
  });

  it("cleans a coverage provider's name and ID", () => {
    const provider = {
      entityType: '2',
      name: 'EDIGAMI TEST CLÍNIC',
      idQualifier: 'XX',
      id: 'EDIGAMI-PMP',
      relationship: '72',
    } as const;
    const [m] = builder()
      .file(file)
      .addSubscriber(person, (b) => b.addCoverage({ ...health, provider }))
      .build().members;
    expect(m?.coverages[0]?.provider).toEqual({
      ...provider,
      name: 'EDIGAMI TEST CLINIC',
    });
    expect(() =>
      builder().addSubscriber(person, (b) =>
        b.addCoverage({ ...health, provider: { ...provider, id: '✓' } }),
      ),
    ).toThrow('coverages[0].provider.id (NM109)');
  });

  it("cleans another insurance's policy number and insurer name", () => {
    const other = {
      payerSequence: 'S',
      policyNumber: 'EDIGAMI-PÓLICY',
      coordination: '1',
      insurer: { entity: 'IN', name: 'EDIGAMI TEST ÍNSURER' },
    } as const;
    const [m] = builder()
      .file(file)
      .addSubscriber(person, (b) =>
        b.addCoverage({ ...health, otherInsurance: [other] }),
      )
      .build().members;
    expect(m?.coverages[0]?.otherInsurance).toEqual([
      {
        ...other,
        policyNumber: 'EDIGAMI-POLICY',
        insurer: { entity: 'IN', name: 'EDIGAMI TEST INSURER' },
      },
    ]);
    expect(() =>
      builder().addSubscriber(person, (b) =>
        b.addCoverage({
          ...health,
          otherInsurance: [{ ...other, policyNumber: '✓' }],
        }),
      ),
    ).toThrow('coverages[0].otherInsurance[0].policyNumber (COB02)');
  });

  it('refuses more than five other insurances, or one that ends before it begins', () => {
    const other = { payerSequence: 'U', coordination: '5' } as const;
    expect(() =>
      builder().addSubscriber(person, (b) =>
        b.addCoverage({ ...health, otherInsurance: Array(6).fill(other) }),
      ),
    ).toThrow('coverages[0].otherInsurance has 6 entries');
    expect(() =>
      builder().addSubscriber(person, (b) =>
        b.addCoverage({
          ...health,
          otherInsurance: [
            {
              ...other,
              start: plainDate(2026, 2, 1),
              end: plainDate(2026, 1, 31),
            },
          ],
        }),
      ),
    ).toThrow('coverages[0].otherInsurance[0].end (DTP*345) is before');
  });

  it('leaves out an empty list of other insurances', () => {
    const [m] = builder()
      .file(file)
      .addSubscriber(person, (b) =>
        b.addCoverage({ ...health, otherInsurance: [] }),
      )
      .build().members;
    expect(m?.coverages[0]).not.toHaveProperty('otherInsurance');
  });

  it('refuses a plan the receiver does not have', () => {
    expect(() =>
      builder().addSubscriber(person, (m) =>
        m.addCoverage({ ...health, plan: 'EDIGAMI-NOPE' }),
      ),
    ).toThrow("receiver 'ump' has no HLT plan 'EDIGAMI-NOPE'");
  });

  it('refuses a plan under the wrong line of business', () => {
    const b = new Transaction834Builder({
      sender: hcaPebb,
      receiver: twoLines,
    });
    expect(() =>
      b.addSubscriber(person, (m) =>
        m.addCoverage({ ...health, insuranceLine: 'DEN' }),
      ),
    ).toThrow("receiver 'twoLines' has no DEN plan 'EDIGAMI-UMP-CLASSIC'");
  });

  it("keeps the HSA/CDHP flag on a subscriber's dental coverage", () => {
    const { insuranceLine: _l, plan: _p, ...neutral } = health;
    for (const familyHsa of [true, false]) {
      const model = new Transaction834Builder({
        sender: hcaPebb,
        receiver: deltaCare,
      })
        .file(file)
        .addSubscriber(person, (m) => m.addCoverage({ ...neutral, familyHsa }))
        .build();
      expect(model.members[0]?.coverages[0]?.familyHsa).toBe(familyHsa);
    }
  });

  it('fails the build when the HSA/CDHP flag is on health coverage', () => {
    const b = new Transaction834Builder({ sender: hcaPebb, receiver: ump })
      .file(file)
      .addSubscriber(person, (m) =>
        m.addCoverage({ ...health, plan: 'EDIGAMI-UMP-CDHP', familyHsa: true }),
      );
    expect(() => b.build()).toThrow(/hsa-flag-on-dental-subscriber/);
  });

  it('a dental carrier refuses HLT', () => {
    const b = new Transaction834Builder({
      sender: hcaPebb,
      receiver: deltaCare,
    });
    const refuse = () => b.addSubscriber(person, (m) => m.addCoverage(health));
    expect(refuse).toThrow(CoverageRefusedError);
    expect(refuse).toThrow(
      "receiver 'deltaCare' doesn't offer HLT (it offers DEN)",
    );
  });

  it('a vision carrier refuses HLT', () => {
    const b = new Transaction834Builder({ sender: hcaPebb, receiver: eyeMed });
    expect(() => b.addSubscriber(person, (m) => m.addCoverage(health))).toThrow(
      "receiver 'eyeMed' doesn't offer HLT (it offers VIS)",
    );
  });

  it.each([
    [ump, 'HLT', 'EDIGAMI-UMP-CLASSIC'],
    [deltaCare, 'DEN', 'EDIGAMI-DELTACARE'],
    [eyeMed, 'VIS', 'EDIGAMI-EYEMED'],
    [udp, 'DEN', 'EDIGAMI-UDP'],
    [willamette, 'DEN', 'EDIGAMI-WILLAMETTE'],
    [davisVision, 'VIS', 'EDIGAMI-DAVIS'],
    [metLifeVision, 'VIS', 'EDIGAMI-METLIFE'],
    [kpWa, 'HLT', 'EDIGAMI-KPWA-CLASSIC'],
    [kpNw, 'HLT', 'EDIGAMI-KPNW-CLASSIC'],
  ] as const)(
    'takes the line and plan from %s when the coverage leaves them out',
    (receiver, line, plan) => {
      const { insuranceLine: _, plan: __, ...neutral } = health;
      const model = new Transaction834Builder({ sender: hcaPebb, receiver })
        .file(file)
        .addSubscriber(person, (m) => m.addCoverage(neutral))
        .build();
      expect(model.members[0]?.coverages[0]).toStrictEqual({
        ...health,
        insuranceLine: line,
        plan,
      });
    },
  );

  describe('a plan for Medicare members only', () => {
    const { insuranceLine: _, plan: __, ...neutral } = health;
    const medicare = {
      medicarePlan: 'C',
      medicareClaimNumber: '900010002A',
      medicareStart: plainDate(2026, 11, 1),
    } as const;
    const builder = () =>
      new Transaction834Builder({ sender: hcaPebb, receiver: premera }).file(
        file,
      );

    it('is refused for a member with no INS06', () => {
      const refuse = () =>
        builder().addSubscriber(person, (m) => m.addCoverage(neutral));
      expect(refuse).toThrow(CoverageRefusedError);
      expect(refuse).toThrow(
        "receiver 'premera' plan 'EDIGAMI-PREMERA-PLAN-F' is for Medicare members; the member has no INS06",
      );
    });

    it('is given to a member with INS06, Plan F first', () => {
      const model = builder()
        .addSubscriber({ ...person, ...medicare }, (m) =>
          m.addCoverage(neutral),
        )
        .build();
      expect(model.members[0]?.coverages[0]).toStrictEqual({
        ...health,
        plan: 'EDIGAMI-PREMERA-PLAN-F',
      });
    });

    it("is refused for a dependent with no INS06, whatever the subscriber's", () => {
      const refuse = () =>
        builder()
          .addSubscriber({ ...person, ...medicare }, (m) =>
            m.addCoverage(neutral),
          )
          .addDependent(
            {
              relationship: '01',
              maintenanceType: '021',
              maintenanceReason: '28',
              benefitStatus: 'A',
            },
            (m) =>
              m.addCoverage({ ...neutral, plan: 'EDIGAMI-PREMERA-PLAN-G' }),
          );
      expect(refuse).toThrow(
        "receiver 'premera' plan 'EDIGAMI-PREMERA-PLAN-G' is for Medicare members; the member has no INS06",
      );
    });

    it("sends UnitedHealthcare's REF*38 for the kind of file", () => {
      // A full file sends every member as an audit record (030, XN).
      const build = (action: '2' | '4') => {
        const audit = action === '4';
        return new Transaction834Builder({
          sender: hcaPebb,
          receiver: uhcMedicare,
        })
          .file({ ...file, action })
          .addSubscriber(
            {
              ...person,
              ...medicare,
              ...(audit
                ? { maintenanceType: '030', maintenanceReason: 'XN' }
                : {}),
            },
            (m) =>
              m.addCoverage({
                ...neutral,
                ...(audit ? { maintenanceType: '030' } : {}),
              }),
          )
          .build();
      };
      expect(build('2').header.policyNumber).toBe('EDIGAMI-UHC-CHG');
      expect(build('4').header.policyNumber).toBe('EDIGAMI-UHC-AUD');
      expect(build('2').members[0]?.coverages[0]?.plan).toBe(
        'EDIGAMI-UHC-MAPD-BALANCE',
      );
    });

    it("is refused for Kaiser WA's Medicare plan too", () => {
      const refuse = () =>
        new Transaction834Builder({ sender: hcaPebb, receiver: kpWa })
          .file(file)
          .addSubscriber(person, (m) =>
            m.addCoverage({ ...health, plan: 'EDIGAMI-KPWA-MEDICARE' }),
          );
      expect(refuse).toThrow(CoverageRefusedError);
    });

    it('copies Medicare Part D onto the subscriber and a dependent', () => {
      const partD = { enrolled: true, date: plainDate(2027, 1, 1) };
      const spousePartD = { enrolled: false };
      const model = new Transaction834Builder({
        sender: hcaPebb,
        receiver: ump,
      })
        .file(file)
        .addSubscriber({ ...person, ...medicare, medicarePartD: partD }, (m) =>
          m.addCoverage(neutral),
        )
        .addDependent(
          {
            relationship: '01',
            maintenanceType: '021',
            maintenanceReason: '28',
            benefitStatus: 'A',
            ...medicare,
            medicareClaimNumber: '900010003A',
            medicarePartD: spousePartD,
          },
          (m) => m.addCoverage(neutral),
        )
        .build();
      const [subscriber, spouse] = model.members;
      expect(subscriber?.medicarePartD).toStrictEqual(partD);
      expect(subscriber?.medicarePartD).not.toBe(partD);
      expect(spouse?.medicarePartD).toStrictEqual(spousePartD);
    });

    it('fails a build that sends Medicare Part D to uhcMedicare', () => {
      expect(() =>
        new Transaction834Builder({ sender: hcaPebb, receiver: uhcMedicare })
          .file(file)
          .addSubscriber(
            {
              ...person,
              ...medicare,
              medicarePartD: { enrolled: true, date: plainDate(2027, 1, 1) },
            },
            (m) => m.addCoverage(neutral),
          )
          .build(),
      ).toThrow(
        "rule 'medicare-part-d-for-ump' (HCA-4.12 #212–239 (inferred)) failed: member[0] has loop 2700, but the payer is 'EDIGAMI-UHC', not UMP",
      );
    });
  });

  it('takes the first plan under a given line', () => {
    const { plan: _, ...noPlan } = health;
    const model = new Transaction834Builder({
      sender: hcaPebb,
      receiver: twoLines,
    })
      .file(file)
      .addSubscriber(person, (m) =>
        m.addCoverage({ ...noPlan, insuranceLine: 'DEN' }),
      )
      .build();
    expect(model.members[0]?.coverages[0]?.plan).toBe('EDIGAMI-DEN-1');
  });

  it('needs insuranceLine when the receiver offers several lines', () => {
    const { insuranceLine: _, ...noLine } = health;
    const b = new Transaction834Builder({
      sender: hcaPebb,
      receiver: twoLines,
    });
    expect(() => b.addSubscriber(person, (m) => m.addCoverage(noLine))).toThrow(
      "receiver 'twoLines' offers HLT, DEN; give insuranceLine",
    );
  });

  it('needs file() before build()', () => {
    expect(() => builder().addSubscriber(person).build()).toThrow(
      'call file() before build()',
    );
  });

  it('needs at least one member', () => {
    expect(() => builder().file(file).build()).toThrow(
      'an 834 needs at least one member',
    );
  });

  it('refuses a receiver of another sender, at run time and compile time', () => {
    const other: SenderProfile = { ...hcaPebb, name: 'other' };
    expect(
      () =>
        new Transaction834Builder({
          sender: other,
          receiver: ump as ReceiverProfile,
        }),
    ).toThrow(
      "receiver profile 'ump' belongs to sender 'hcaPebb', not 'other'",
    );
    const typed = other as SenderProfile<'other'>;
    expect(
      // @ts-expect-error: `ump` is typed to `hcaPebb`, not `other`.
      () => new Transaction834Builder({ sender: typed, receiver: ump }),
    ).toThrow();
  });
});

describe('seeded defaults', () => {
  const minimal = {
    maintenanceType: '021',
    maintenanceReason: '28',
    benefitStatus: 'A',
  } as const;

  function build(
    seed: number,
    ...inputs: SubscriberInput[]
  ): readonly Member[] {
    const b = new Transaction834Builder(
      { sender: hcaPebb, receiver: ump },
      { seed },
    ).file(file);
    for (const input of inputs) b.addSubscriber(input);
    return b.build().members;
  }

  it('fills every member field the scenario leaves out', () => {
    const [member] = build(1, minimal);
    expect(member?.name.first).toContain('TEST');
    expect(member?.name.last).toContain('TEST');
    expect(isSyntheticSsn(member?.ssn ?? '')).toBe(true);
    expect(member?.subscriberId).toBe(member?.ssn);
    expect(member?.address?.lines[0]).toContain('TEST');
    expect(member?.address?.state).toBe('WA');
    expect(['F', 'M']).toContain(member?.demographics.gender);
  });

  it('makes subscribers 22 to 64 years old on the file date', () => {
    for (let seed = 0; seed < 300; seed++) {
      const birth = build(seed, minimal)[0]?.demographics.birthDate;
      if (birth === undefined) throw new Error('no member');
      expect(compare(birth, addMonths(file.asOf, -12 * 65))).toBe(1);
      expect(compare(birth, addMonths(file.asOf, -12 * 22))).toBeLessThan(1);
    }
  });

  it('gives the same values for the same seed and others for another', () => {
    expect(build(5, minimal)).toStrictEqual(build(5, minimal));
    expect(build(6, minimal)).not.toStrictEqual(build(5, minimal));
  });

  it('changes only the field that is given', () => {
    const [generated] = build(3, minimal);
    const [named] = build(3, {
      ...minimal,
      name: { last: 'TESTGIVEN', first: 'TESTONLY' },
    });
    const [born] = build(3, {
      ...minimal,
      demographics: { birthDate: plainDate(1990, 1, 1) },
    });
    expect(named).toStrictEqual({
      ...generated,
      name: { last: 'TESTGIVEN', first: 'TESTONLY' },
    });
    expect(born?.demographics).toStrictEqual({
      birthDate: plainDate(1990, 1, 1),
      gender: generated?.demographics.gender,
    });
  });

  it('gives some subscribers a suffix, and keeps one given', () => {
    const generated = Array.from(
      { length: 200 },
      (_, seed) => build(seed, minimal)[0]?.name.suffix,
    );
    expect(generated.some((s) => s === undefined)).toBe(true);
    expect(generated.filter((s) => s !== undefined).length).toBeGreaterThan(5);
    const name = { last: "O'TESTNAME-BRAVO", first: 'TESTALPHA', suffix: 'JR' };
    expect(build(3, { ...minimal, name })[0]?.name).toStrictEqual(name);
  });

  it('makes the names of some subscribers as long as NM103 and NM104 allow', () => {
    const names = Array.from(
      { length: 200 },
      (_, seed) => build(seed, minimal)[0]?.name,
    );
    const long = names.filter((n) => n?.last.length === nameMaxLengths.last);
    expect(long.length).toBeGreaterThan(2);
    for (const n of long) expect(n?.first).toHaveLength(nameMaxLengths.first);
    for (const n of names) {
      expect(n?.last.length).toBeLessThanOrEqual(nameMaxLengths.last);
      expect(n?.first.length).toBeLessThanOrEqual(nameMaxLengths.first);
    }
  });

  it('keeps a given name at the maximum lengths and refuses one longer', () => {
    const name = {
      last: 'TEST'.padEnd(nameMaxLengths.last, 'L'),
      first: 'TEST'.padEnd(nameMaxLengths.first, 'F'),
      middle: 'TEST'.padEnd(nameMaxLengths.middle, 'M'),
      suffix: 'TEST'.padEnd(nameMaxLengths.suffix, 'S'),
    };
    expect(build(3, { ...minimal, name })[0]?.name).toStrictEqual(name);
    expect(() =>
      build(3, { ...minimal, name: { ...name, last: `${name.last}L` } }),
    ).toThrow("name.last (NM103) can be at most 60 characters, got 61: 'TEST");
    expect(() =>
      build(3, { ...minimal, name: { ...name, first: `${name.first}F` } }),
    ).toThrow('name.first (NM104) can be at most 35 characters, got 36');
    expect(() =>
      build(3, { ...minimal, name: { ...name, middle: `${name.middle}M` } }),
    ).toThrow('name.middle (NM105) can be at most 25 characters, got 26');
    expect(() =>
      build(3, { ...minimal, name: { ...name, suffix: `${name.suffix}S` } }),
    ).toThrow('name.suffix (NM107) can be at most 10 characters, got 11');
  });

  it('folds accented letters in a given name and address to ASCII', () => {
    const [member] = build(3, {
      ...minimal,
      name: { last: 'TESTPEÑA', first: 'TESTJOSÉ', middle: 'É', suffix: 'Ⅲ' },
      address: {
        lines: ['12 TESTMÜLLER STRASSE', 'APT Ç'],
        city: 'TESTSÃO',
        state: 'WA',
        zip: '98101',
      },
      mailingAddress: {
        lines: ['PO BOX 1 TESTÅ'],
        city: 'TESTÖ',
        state: 'WA',
        zip: '98101',
      },
    });
    expect(member?.name).toStrictEqual({
      last: 'TESTPENA',
      first: 'TESTJOSE',
      middle: 'E',
      suffix: 'III',
    });
    expect(member?.address).toStrictEqual({
      lines: ['12 TESTMULLER STRASSE', 'APT C'],
      city: 'TESTSAO',
      state: 'WA',
      zip: '98101',
    });
    expect(member?.mailingAddress).toStrictEqual({
      lines: ['PO BOX 1 TESTA'],
      city: 'TESTO',
      state: 'WA',
      zip: '98101',
    });
  });

  it('checks the length of a name after folding it', () => {
    const last = 'TEST'.padEnd(nameMaxLengths.last, 'É');
    expect(
      build(3, { ...minimal, name: { last, first: 'TESTA' } })[0]?.name,
    ).toStrictEqual({
      last: 'TEST'.padEnd(nameMaxLengths.last, 'E'),
      first: 'TESTA',
    });
  });

  it('refuses a character in a name or address with no ASCII form', () => {
    expect(() =>
      build(3, { ...minimal, name: { last: 'TESTSTRAßE', first: 'TESTA' } }),
    ).toThrow(
      "name.last (NM103) has 'ß', which has no ASCII form: 'TESTSTRAßE'",
    );
    expect(() =>
      build(3, { ...minimal, name: { last: 'TESTB', first: 'TEST😀' } }),
    ).toThrow("name.first (NM104) has '😀', which has no ASCII form");
    expect(() =>
      build(3, { ...minimal, name: { last: 'TESTB', first: 'TEST\tA' } }),
    ).toThrow('name.first (NM104) has');
    const address = {
      lines: ['1 TESTŁ ST'],
      city: 'SEATTLE',
      state: 'WA',
      zip: '98101',
    } as const;
    expect(() => build(3, { ...minimal, address })).toThrow(
      "address.lines[0] (N301) has 'Ł', which has no ASCII form",
    );
    expect(() =>
      build(3, {
        ...minimal,
        mailingAddress: { ...address, lines: ['1 TEST ST'], city: 'TESTŁ' },
      }),
    ).toThrow("mailingAddress.city (N401) has 'Ł'");
    expect(() =>
      build(3, {
        ...minimal,
        contact: [
          { type: 'TE', number: '3605550100' },
          { type: 'EM', number: 'testł@example.com' },
        ],
      }),
    ).toThrow("contact[1].number (PER06) has 'ł'");
    expect(() =>
      build(3, { ...minimal, employer: { name: 'EDIGAMI TESTŁ' } }),
    ).toThrow("employer.name (NM103) has 'Ł'");
    expect(() =>
      build(3, {
        ...minimal,
        employer: { name: 'EDIGAMI TEST SPONSOR', phone: '314555ł0163' },
      }),
    ).toThrow("employer.phone (PER04) has 'ł'");
    expect(() =>
      build(3, { ...minimal, employer: { name: 'E'.repeat(61) } }),
    ).toThrow('employer.name (NM103) can be at most 60 characters, got 61');
    expect(() =>
      build(3, { ...minimal, income: { frequency: '4', amount: '1,850' } }),
    ).toThrow('income.amount (ICM02) must be dollars');
    expect(() =>
      build(3, { ...minimal, income: { frequency: '4', amount: '18.505' } }),
    ).toThrow('income.amount (ICM02) must be dollars');
    expect(() =>
      build(3, { ...minimal, amounts: [{ qualifier: 'D2', amount: '$20' }] }),
    ).toThrow('amounts[0].amount (AMT02) must be dollars');
    expect(() =>
      build(3, {
        ...minimal,
        amounts: [
          { qualifier: 'B9', amount: '40' },
          { qualifier: 'B9', amount: '10' },
        ],
      }),
    ).toThrow('amounts[1].qualifier (AMT01) repeats "B9"');
    expect(() =>
      build(3, { ...minimal, languages: [{ code: 'EN', use: '6' }] }),
    ).toThrow('languages[0].code (LUI02) must be an ISO 639 code');
    expect(() =>
      build(3, {
        ...minimal,
        languages: [
          { code: 'eng', use: '7' },
          { code: 'eng', use: '7' },
        ],
      }),
    ).toThrow('languages[1] repeats "eng" with LUI04 "7"');
  });

  it('leaves earlier members unchanged when one is added', () => {
    const [alone] = build(9, minimal);
    const [first, second] = build(9, minimal, minimal);
    expect(first).toStrictEqual(alone);
    expect(second?.ssn).not.toBe(first?.ssn);
  });

  it('generates a subscriber ID when the SSN is null', () => {
    const [member] = build(2, { ...minimal, ssn: null });
    expect(member).not.toHaveProperty('ssn');
    expect(isSyntheticSsn(member?.subscriberId ?? '')).toBe(true);
  });

  it('builds a model with defaults that survives a JSON round trip', () => {
    const members = build(4, minimal, minimal, minimal);
    expect(JSON.parse(JSON.stringify(members))).toStrictEqual(members);
  });

  it('refuses a seed outside 0 to 2^32 - 1', () => {
    expect(
      () =>
        new Transaction834Builder(
          { sender: hcaPebb, receiver: ump },
          { seed: -1 },
        ),
    ).toThrow(RangeError);
  });
});

describe('addDependent', () => {
  const addition = {
    maintenanceType: '021',
    maintenanceReason: '28',
    benefitStatus: 'A',
  } as const;
  const family: Coverage = { ...health, coverageLevel: 'FAM' };
  const spouse = { ...addition, relationship: '01' } as const;
  const child = { ...addition, relationship: '19' } as const;

  function household(seed: number, ...dependents: DependentInput[]): Member[] {
    const b = new Transaction834Builder(
      { sender: hcaPebb, receiver: ump },
      { seed },
    )
      .file(file)
      .addSubscriber(addition, (m) => m.addCoverage(family));
    for (const d of dependents) b.addDependent(d, (m) => m.addCoverage(family));
    return b.build().members as Member[];
  }

  it('gives some dependents a suffix of their own', () => {
    const suffixes = Array.from(
      { length: 200 },
      (_, seed) => household(seed, child)[1]?.name.suffix,
    );
    expect(suffixes.filter((s) => s !== undefined).length).toBeGreaterThan(5);
  });

  it('gives a dependent a first name as long as NM104 allows, and refuses one longer', () => {
    const firsts = Array.from(
      { length: 200 },
      (_, seed) => household(seed, child)[1]?.name.first ?? '',
    );
    expect(firsts.some((f) => f.length === nameMaxLengths.first)).toBe(true);
    expect(firsts.every((f) => f.length <= nameMaxLengths.first)).toBe(true);
    const first = 'TEST'.padEnd(nameMaxLengths.first + 1, 'F');
    expect(() =>
      household(1, { ...child, name: { last: 'TESTKID', first } }),
    ).toThrow('name.first (NM104) can be at most 35 characters, got 36');
  });

  it('folds the given name of a dependent and address, and refuses one with no ASCII form', () => {
    const [, kid] = household(1, {
      ...child,
      name: { last: 'TESTKID', first: 'TESTZOË' },
      address: {
        lines: ['1 TESTÉ ST'],
        city: 'SEATTLE',
        state: 'WA',
        zip: '98101',
      },
    });
    expect(kid?.name).toStrictEqual({ last: 'TESTKID', first: 'TESTZOE' });
    expect(kid?.address?.lines).toStrictEqual(['1 TESTE ST']);
    expect(() =>
      household(1, { ...child, name: { last: 'TESTKID', first: 'TESTŁ' } }),
    ).toThrow("name.first (NM104) has 'Ł'");
  });

  it('needs a subscriber first', () => {
    expect(() => builder().addDependent(child)).toThrow(
      'add a subscriber before its dependents',
    );
  });

  it('carries a death date given, and none by default', () => {
    const [head, dep] = terminateSpouseDeath.build().members;
    expect(head).not.toHaveProperty('deathDate');
    expect(dep?.deathDate).toStrictEqual(plainDate(2026, 12, 3));
  });

  it('carries INS10 and loop 2200 given, and neither by default', () => {
    const [head, dep] = changeDependentDisability.build().members;
    expect(head).not.toHaveProperty('disabled');
    expect(head).not.toHaveProperty('disabilities');
    expect(dep?.disabled).toBe(true);
    expect(dep?.disabilities).toStrictEqual([
      { type: '3', start: plainDate(2018, 3, 1) },
    ]);
  });

  it('carries a given PER contact on the subscriber, in order', () => {
    const [m] = wahbeAddSubscriber.build().members;
    expect(m?.contact?.map((c) => c.type)).toEqual(['TE', 'AP', 'EM']);
    const [plain] = addSubscriberAlone.build().members;
    expect(plain).not.toHaveProperty('contact');
  });

  it('carries a given ICM income on the subscriber', () => {
    const [m] = ihcpAddSubscriber.build().members;
    expect(m?.income).toEqual({ frequency: '4', amount: '1850' });
    const [plain] = addSubscriberAlone.build().members;
    expect(plain).not.toHaveProperty('income');
  });

  it('carries given AMT amounts on the subscriber', () => {
    const [m] = ihcpAddSubscriber.build().members;
    expect(m?.amounts).toEqual([{ qualifier: 'D2', amount: '20' }]);
    const [plain] = addSubscriberAlone.build().members;
    expect(plain).not.toHaveProperty('amounts');
  });

  it('carries given AMT amounts on the second coverage only', () => {
    const [m] = ihcpAddSubscriber.build().members;
    expect(m?.coverages[0]).not.toHaveProperty('amounts');
    expect(m?.coverages[1]?.amounts).toEqual([
      { qualifier: 'FK', amount: '1850' },
      { qualifier: 'P3', amount: '20' },
    ]);
  });

  it('carries a given provider on the first coverage only', () => {
    const [m] = ihcpAddSubscriber.build().members;
    expect(m?.coverages[0]?.provider).toEqual({
      entityType: '2',
      name: 'EDIGAMI TEST CLINIC',
      idQualifier: 'XX',
      id: 'EDIGAMI-PMP-NPI',
      relationship: '72',
    });
    expect(m?.coverages[1]).not.toHaveProperty('provider');
  });

  it('carries a given 2100D employer on the subscriber', () => {
    const [m] = apexAddSubscriber.build().members;
    expect(m?.employer).toEqual({
      name: 'EDIGAMI TEST SPONSOR',
      phone: '3145550163',
    });
    const [plain] = addSubscriberAlone.build().members;
    expect(plain).not.toHaveProperty('employer');
  });

  it('keeps the 2100D employer after 2100B and 2100C, in file order', () => {
    const [m] = builder()
      .file(file)
      .addSubscriber({
        ...person,
        maintenanceType: '001',
        mailingAddress: {
          lines: ['PO BOX 100'],
          city: 'LACEY',
          state: 'WA',
          zip: '98503',
        },
        employer: { name: 'EDIGAMI TEST SPONSOR' },
        incorrect: {},
      })
      .build().members;
    expect(m?.employer).toEqual({ name: 'EDIGAMI TEST SPONSOR' });
    const keys = Object.keys(m ?? {});
    expect(keys.indexOf('incorrect')).toBeLessThan(keys.indexOf('employer'));
    expect(keys.indexOf('mailingAddress')).toBeLessThan(
      keys.indexOf('employer'),
    );
    expect(keys.indexOf('employer')).toBeLessThan(keys.indexOf('coverages'));
  });

  it('carries the given other insurance on the coverage', () => {
    const [m] = apexAddSubscriber.build().members;
    expect(m?.coverages[0]?.otherInsurance).toEqual([
      {
        payerSequence: 'S',
        policyNumber: 'EDIGAMI-OTHER-POLICY',
        coordination: '1',
        start: plainDate(2025, 1, 1),
        insurer: { entity: 'IN', name: 'EDIGAMI TEST OTHER INSURER' },
      },
    ]);
  });

  it('carries a given HLH health code on the subscriber', () => {
    const [m] = wahbeAddSubscriber.build().members;
    expect(m?.health).toEqual({ code: 'N' });
    const [plain] = addSubscriberAlone.build().members;
    expect(plain).not.toHaveProperty('health');
  });

  it('carries given LUI languages on the subscriber', () => {
    const [m] = wahbeAddSubscriber.build().members;
    expect(m?.languages).toEqual([
      { code: 'eng', use: '6' },
      { code: 'spa', use: '7' },
    ]);
    const [plain] = addSubscriberAlone.build().members;
    expect(plain).not.toHaveProperty('languages');
  });

  it('carries a given signature date on the coverage', () => {
    const [m] = addSubscriberSignatureDate.build().members;
    expect(m?.coverages[0]?.signatureDate).toEqual(plainDate(2026, 11, 20));
  });

  it('carries a given REF*1L, with reason 09 and the gender it ends in', () => {
    const [m] = changeSubscriberCobra.build().members;
    expect(m?.maintenanceReason).toBe('09');
    expect(m?.groupNumber).toBe('CZZZZZZ F');
    expect(m?.demographics.gender).toBe('F');
  });

  it('carries the Medicare fields and retirement date given', () => {
    const [m] = changeSubscriberRetire.build().members;
    expect(m).toMatchObject({
      maintenanceReason: '04',
      medicarePlan: 'C',
      groupNumber: 'RZZZZZZ M',
      medicareClaimNumber: '900150015A',
      retirementDate: plainDate(2026, 12, 31),
      medicareStart: plainDate(2026, 11, 1),
    });
  });

  it('gives a dependent the Medicare fields given, and no retirement date', () => {
    const [, d] = new Transaction834Builder(
      { sender: hcaPebb, receiver: ump },
      { seed: 1 },
    )
      .file(file)
      .addSubscriber({ ...person, maintenanceType: '001' })
      .addDependent({
        ...person,
        maintenanceType: '001',
        relationship: '01',
        medicarePlan: 'A',
        medicareClaimNumber: '900150016A',
        medicareStart: plainDate(2026, 6, 1),
      })
      .build().members;
    expect(d).toMatchObject({
      medicarePlan: 'A',
      medicareClaimNumber: '900150016A',
      medicareStart: plainDate(2026, 6, 1),
    });
    expect(d).not.toHaveProperty('retirementDate');
  });

  it('keeps loop 2200 before the coverages when 2100B is added', () => {
    const [m] = new Transaction834Builder(
      { sender: hcaPebb, receiver: ump },
      { seed: 1 },
    )
      .file(file)
      .addSubscriber(
        {
          ...person,
          maintenanceType: '001',
          maintenanceReason: '21',
          disabled: true,
          incorrect: {},
          disabilities: [{ type: '3', start: plainDate(2020, 1, 1) }],
        },
        (b) =>
          b.addCoverage({
            maintenanceType: '001',
            coverageLevel: 'EMP',
            start: plainDate(2026, 1, 1),
          }),
      )
      .build().members;
    const keys = Object.keys(m ?? {});
    expect(keys.indexOf('incorrect')).toBeLessThan(
      keys.indexOf('disabilities'),
    );
    expect(keys.indexOf('disabilities')).toBeLessThan(
      keys.indexOf('coverages'),
    );
  });

  it('writes INS*N with INS02, and no INS08', () => {
    const [, dep] = household(1, spouse);
    expect(dep).toMatchObject({
      subscriber: false,
      relationship: '01',
      maintenanceType: '021',
      maintenanceReason: '28',
      benefitStatus: 'A',
    });
    expect(dep).not.toHaveProperty('employmentStatus');
  });

  it('repeats the subscriber’s REF*0F and REF*1L, last name and address', () => {
    const [head, dep] = household(2, child);
    expect(dep?.subscriberId).toBe(head?.subscriberId);
    expect(dep?.groupNumber).toBe(head?.groupNumber);
    expect(dep?.name.last).toBe(head?.name.last);
    expect(dep?.name.first).toContain('TEST');
    expect(dep?.name.first).not.toBe(head?.name.first);
    expect(dep?.address).toStrictEqual(head?.address);
    expect(dep?.address).not.toBe(head?.address);
    expect(isSyntheticSsn(dep?.ssn ?? '')).toBe(true);
    expect(dep?.ssn).not.toBe(head?.ssn);
  });

  it('keeps what the scenario gives, and leaves out what it nulls', () => {
    const name = { last: 'TESTOTHER', first: 'TESTGIVEN' };
    const [, dep] = household(3, {
      ...child,
      name,
      groupNumber: 'EDIGAMI-GROUP-2',
      ssn: null,
      address: null,
      demographics: { gender: 'U' },
    });
    expect(dep?.name).toStrictEqual(name);
    expect(dep?.groupNumber).toBe('EDIGAMI-GROUP-2');
    expect(dep).not.toHaveProperty('ssn');
    expect(dep).not.toHaveProperty('address');
    expect(dep?.demographics.gender).toBe('U');
  });

  it('repeats the subscriber’s mailing address, unless it is given or null', () => {
    const mailing = {
      lines: ['PO BOX 100'],
      city: 'OLYMPIA',
      state: 'WA',
      zip: '98501',
    } as const;
    const own = { ...mailing, lines: ['PO BOX 200'] } as const;
    const b = new Transaction834Builder(
      { sender: hcaPebb, receiver: ump },
      { seed: 4 },
    )
      .file(file)
      .addSubscriber({ ...addition, mailingAddress: mailing }, (m) =>
        m.addCoverage(family),
      );
    for (const d of [
      spouse,
      { ...child, mailingAddress: own },
      { ...child, mailingAddress: null },
    ]) {
      b.addDependent(d, (m) => m.addCoverage(family));
    }
    const [head, same, given, none] = b.build().members as Member[];
    expect(same?.mailingAddress).toStrictEqual(head?.mailingAddress);
    expect(same?.mailingAddress).not.toBe(head?.mailingAddress);
    expect(given?.mailingAddress).toStrictEqual(own);
    expect(none).not.toHaveProperty('mailingAddress');
  });

  it('makes a spouse or partner 22 to 64 on the file date', () => {
    for (let seed = 0; seed < 200; seed++) {
      for (const relationship of ['01', '53'] as const) {
        const birth = household(seed, { ...spouse, relationship })[1]
          ?.demographics.birthDate;
        if (birth === undefined) throw new Error('no dependent');
        expect(compare(birth, addMonths(file.asOf, -12 * 65))).toBe(1);
        expect(compare(birth, addMonths(file.asOf, -12 * 22))).toBeLessThan(1);
      }
    }
  });

  it('makes a child 0 to 25, at least 16 years younger than the subscriber', () => {
    for (let seed = 0; seed < 300; seed++) {
      for (const relationship of ['19', '10'] as const) {
        const [head, dep] = household(seed, { ...child, relationship });
        const parent = head?.demographics.birthDate;
        const birth = dep?.demographics.birthDate;
        if (parent === undefined || birth === undefined) {
          throw new Error('no member');
        }
        expect(compare(birth, addMonths(parent, 12 * 16))).toBeGreaterThan(-1);
        expect(compare(birth, addMonths(file.asOf, -12 * 26))).toBe(1);
        expect(compare(birth, file.asOf)).toBeLessThan(1);
      }
    }
  });

  it('refuses to generate a child for a subscriber under 16', () => {
    const b = builder()
      .file(file)
      .addSubscriber({
        ...addition,
        demographics: { birthDate: plainDate(2015, 1, 1) },
      })
      .addDependent(child);
    expect(() => b.build()).toThrow(
      "can't generate a child: the subscriber is under 16 on 20261210",
    );
  });

  it('follows the subscriber added last', () => {
    const members = builder()
      .file(file)
      .addSubscriber({ ...addition, subscriberId: '900010011' })
      .addDependent(child)
      .addSubscriber({ ...addition, subscriberId: '900010022' })
      .addDependent(spouse)
      .addDependent(child)
      .build().members;
    expect(members.map((m) => [m.subscriber, m.subscriberId])).toStrictEqual([
      [true, '900010011'],
      [false, '900010011'],
      [true, '900010022'],
      [false, '900010022'],
      [false, '900010022'],
    ]);
  });

  it('leaves the subscriber unchanged when a dependent is added', () => {
    const [alone] = household(7);
    const [head] = household(7, spouse, child);
    expect(head).toStrictEqual(alone);
  });

  it('fails the build when a dependent’s HD05 differs from the subscriber’s', () => {
    const b = builder()
      .file(file)
      .addSubscriber(addition, (m) => m.addCoverage(family))
      .addDependent(child, (m) =>
        m.addCoverage({ ...family, coverageLevel: 'ECH' }),
      );
    expect(() => b.build()).toThrow(/household-shares-coverage-level/);
  });

  it('fails the build when a dependent’s plan isn’t the subscriber’s', () => {
    const b = new Transaction834Builder({ sender: hcaPebb, receiver: twoLines })
      .file(file)
      .addSubscriber(addition, (m) => m.addCoverage(family))
      .addDependent(child, (m) =>
        m.addCoverage({
          ...family,
          insuranceLine: 'DEN',
          plan: 'EDIGAMI-DEN-1',
        }),
      );
    expect(() => b.build()).toThrow(/dependent-shares-subscriber-plan/);
  });

  it('adds a newborn to an enrolled subscriber as a change', () => {
    const born = plainDate(2026, 11, 24);
    const [head, baby] = builder()
      .file(file)
      .addSubscriber(
        { maintenanceType: '001', maintenanceReason: 'XN', benefitStatus: 'A' },
        (m) =>
          m.addCoverage({
            ...health,
            maintenanceType: '001',
            coverageLevel: 'ECH',
            start: plainDate(2026, 1, 1),
          }),
      )
      .addDependent(
        {
          maintenanceType: '021',
          maintenanceReason: '02',
          benefitStatus: 'A',
          relationship: '19',
          ssn: null,
          demographics: { birthDate: born },
        },
        (m) =>
          m.addCoverage({
            ...health,
            coverageLevel: 'ECH',
            start: born,
          }),
      )
      .build().members as [Member, Member];
    expect(head.maintenanceType).toBe('001');
    expect(baby).toMatchObject({
      maintenanceType: '021',
      maintenanceReason: '02',
      subscriberId: head.subscriberId,
      demographics: { birthDate: born },
    });
    expect(baby).not.toHaveProperty('ssn');
    expect(baby.coverages[0]?.start).toStrictEqual(born);
  });

  it('builds a household that survives a JSON round trip', () => {
    const members = household(4, spouse, child, { ...child, ssn: null });
    expect(JSON.parse(JSON.stringify(members))).toStrictEqual(members);
  });
});

describe('loop 2100B (incorrect)', () => {
  const change = {
    maintenanceType: '001',
    maintenanceReason: 'XN',
    benefitStatus: 'A',
  } as const;
  const existing: Coverage = { ...health, maintenanceType: '001' };

  function changed(seed: number, input: Partial<SubscriberInput> = {}): Member {
    const model = new Transaction834Builder(
      { sender: hcaPebb, receiver: ump },
      { seed },
    )
      .file(file)
      .addSubscriber({ ...change, incorrect: {}, ...input }, (m) =>
        m.addCoverage(existing),
      )
      .build();
    return model.members[0] as Member;
  }

  it('keeps the first name, middle name and suffix and generates another last name', () => {
    for (let seed = 0; seed < 50; seed++) {
      const m = changed(seed);
      expect(m.incorrect?.name.first).toBe(m.name.first);
      expect(m.incorrect?.name.middle).toBe(m.name.middle);
      expect(m.incorrect?.name.suffix).toBe(m.name.suffix);
      expect(m.incorrect?.name.last).not.toBe(m.name.last);
      expect(m.incorrect?.name.last).toMatch(/TEST/);
    }
  });

  it('refuses a previous name longer than NM103 allows', () => {
    const last = 'TEST'.padEnd(nameMaxLengths.last + 1, 'L');
    expect(() => changed(1, { incorrect: { name: { last } } })).toThrow(
      'incorrect.name.last (NM103) can be at most 60 characters, got 61',
    );
  });

  it('folds a previous name to ASCII, and refuses one with no ASCII form', () => {
    const m = changed(1, { incorrect: { name: { last: 'TESTNUÑEZ' } } });
    expect(m.incorrect?.name.last).toBe('TESTNUNEZ');
    expect(() =>
      changed(1, { incorrect: { name: { last: 'TESTGROß' } } }),
    ).toThrow("incorrect.name.last (NM103) has 'ß'");
  });

  it('leaves out the previous SSN and demographics unless given', () => {
    const m = changed(1);
    expect(Object.keys(m.incorrect ?? {})).toEqual(['name']);
  });

  it('keeps the fields given and copies the rest from the member', () => {
    const m = changed(2, {
      incorrect: {
        name: { first: 'TESTOLDFIRST' },
        ssn: '900010009',
        demographics: { gender: 'U' },
      },
    });
    expect(m.incorrect).toStrictEqual({
      name: { ...m.name, first: 'TESTOLDFIRST' },
      ssn: '900010009',
      demographics: { ...m.demographics, gender: 'U' },
    });
  });

  it('changes no other generated value', () => {
    const { incorrect: _i, ...withIt } = changed(3);
    const without = new Transaction834Builder(
      { sender: hcaPebb, receiver: ump },
      { seed: 3 },
    )
      .file(file)
      .addSubscriber(change, (m) => m.addCoverage(existing))
      .build().members[0];
    expect(withIt).toStrictEqual(without);
  });

  it('places loop 2100B before the coverages, in file order', () => {
    expect(Object.keys(changed(4)).slice(-2)).toEqual([
      'incorrect',
      'coverages',
    ]);
  });

  it('works for a dependent too', () => {
    const model = new Transaction834Builder({ sender: hcaPebb, receiver: ump })
      .file(file)
      .addSubscriber({ ...change }, (m) =>
        m.addCoverage({ ...existing, coverageLevel: 'ESP' }),
      )
      .addDependent(
        {
          ...change,
          relationship: '01',
          incorrect: { name: { last: 'TESTOLD' } },
        },
        (m) => m.addCoverage({ ...existing, coverageLevel: 'ESP' }),
      )
      .build();
    const spouse = model.members[1] as Member;
    expect(spouse.incorrect?.name).toStrictEqual({
      ...spouse.name,
      last: 'TESTOLD',
    });
  });

  it('fails the build when the member isn’t a change', () => {
    expect(() =>
      changed(5, { maintenanceType: '021', maintenanceReason: '28' }),
    ).toThrow(/incorrect-member-on-change/);
  });

  it('survives a JSON round trip', () => {
    const m = changed(6, { incorrect: { demographics: { gender: 'U' } } });
    expect(JSON.parse(JSON.stringify(m))).toStrictEqual(m);
  });
});
