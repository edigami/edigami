import { describe, expect, it } from 'vitest';
import {
  carrierPlaceholder,
  combinations,
  hasCarrierConstants,
  withoutCarrier,
  withoutCarrierConstants,
} from './combinations.ts';
import { plainDate } from './dates.ts';
import { deltaCare } from './profiles/delta-care.ts';
import { eyeMed } from './profiles/eye-med.ts';
import { hcaPebb } from './profiles/hca-pebb.ts';
import { receivers } from './profiles/index.ts';
import type { ReceiverProfile } from './profiles/profile.ts';
import { udp } from './profiles/udp.ts';
import { uhcMedicare } from './profiles/uhc-medicare.ts';
import { ump } from './profiles/ump.ts';
import { scenario } from './scenario.ts';
import { addSubscriberAlone } from './scenarios/add-subscriber-alone.ts';
import { allAtOnce } from './scenarios/all-at-once.ts';
import { allAtOnceDental } from './scenarios/all-at-once-dental.ts';
import { changeSubscriberRetire } from './scenarios/change-subscriber-retire.ts';
import { changeSubscriberRetirePartD } from './scenarios/change-subscriber-retire-part-d.ts';
import { scenarios } from './scenarios/index.ts';

/** The carriers the hcaPebb scenarios below are built for. */
const hcaReceivers = receivers.filter((r) => r.sender === 'hcaPebb');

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
} as const;

const coverage = {
  maintenanceType: '021',
  coverageLevel: 'EMP',
  start: plainDate(2027, 1, 1),
} as const;

const neutral = scenario(
  {
    id: 'neutral',
    description: 'Carrier-neutral.',
    tags: ['test'],
    profiles: { sender: hcaPebb, receiver: ump },
  },
  (b) => b.file(file).addSubscriber(person, (m) => m.addCoverage(coverage)),
);

describe('withoutCarrier', () => {
  it('takes out exactly the carrier identity of G3', () => {
    const model = addSubscriberAlone.build();
    const c = carrierPlaceholder;
    expect(withoutCarrier(model)).toStrictEqual({
      ...model,
      interchange: {
        ...model.interchange,
        receiverId: c,
        groupReceiverCode: c,
      },
      payer: { ...model.payer, name: c, id: c },
      members: model.members.map((m) => ({
        ...m,
        coverages: m.coverages.map((cov) => ({
          ...cov,
          insuranceLine: c,
          plan: c,
        })),
      })),
    });
  });

  it('leaves the model alone', () => {
    const model = addSubscriberAlone.build();
    const before = JSON.stringify(model);
    withoutCarrier(model);
    expect(JSON.stringify(model)).toBe(before);
  });
});

describe('withoutCarrierConstants', () => {
  const model = neutral.build(undefined, deltaCare);

  it("takes out a policy number that is the receiver's constant", () => {
    const { policyNumber: _p, ...header } = model.header;
    expect(withoutCarrierConstants(model, deltaCare)).toStrictEqual({
      ...model,
      header,
    });
  });

  it("keeps a policy number that isn't the receiver's", () => {
    const other = {
      ...model,
      header: { ...model.header, policyNumber: 'EDIGAMI-OTHER-POLICY' },
    };
    expect(withoutCarrierConstants(other, deltaCare)).toBe(other);
    expect(withoutCarrierConstants(model, ump)).toBe(model);
  });

  // UnitedHealthcare's policy number depends on the kind of file (BGN08).
  it('takes out the policy number for the kind of file', () => {
    const changes = changeSubscriberRetire.build(undefined, uhcMedicare);
    expect(changes.header.policyNumber).toBe('EDIGAMI-UHC-CHG');
    const fullFile = {
      ...changes,
      header: {
        ...changes.header,
        action: '4',
        policyNumber: 'EDIGAMI-UHC-AUD',
      },
    } as const;
    for (const m of [changes, fullFile]) {
      const { policyNumber: _p, ...header } = m.header;
      expect(withoutCarrierConstants(m, uhcMedicare)).toStrictEqual({
        ...m,
        header,
      });
    }
  });

  it('keeps a policy number meant for the other kind of file', () => {
    const changes = changeSubscriberRetire.build(undefined, uhcMedicare);
    const fullFile = {
      ...changes,
      header: { ...changes.header, action: '4' },
    } as const;
    expect(withoutCarrierConstants(fullFile, uhcMedicare)).toBe(fullFile);
  });

  it('knows which carriers have constants', () => {
    expect(receivers.filter(hasCarrierConstants).map((r) => r.name)).toEqual([
      'ump',
      'deltaCare',
      'udp',
      'uhcMedicare',
      'wahbeHealth',
      'ihcpHip',
      'apex',
    ]);
  });
});

describe('combinations', () => {
  it('builds a carrier-neutral scenario for the dental and vision carriers', () => {
    const den = neutral.build(undefined, deltaCare);
    expect(den.interchange.receiverId).toBe('EDIGAMI-DELTA');
    expect(den.payer.id).toBe('EDIGAMI-DELTA');
    expect(den.members[0]?.coverages[0]).toMatchObject({
      insuranceLine: 'DEN',
      plan: 'EDIGAMI-DELTACARE',
    });
    const vis = neutral.build(undefined, eyeMed);
    expect(vis.members[0]?.coverages[0]).toMatchObject({
      insuranceLine: 'VIS',
      plan: 'EDIGAMI-EYEMED',
    });
  });

  it('calls a carrier the same when it differs only in identity', () => {
    expect(combinations(neutral, receivers)).toContainEqual({
      receiver: 'eyeMed',
      outcome: 'same',
    });
  });

  it("calls DeltaCare's and UDP's REF*38 a carrier constant", () => {
    expect(neutral.build(undefined, deltaCare).header.policyNumber).toBe(
      'EDIGAMI-DELTA-POLICY',
    );
    expect(neutral.build(undefined, udp).header.policyNumber).toBe(
      'EDIGAMI-UDP-POLICY',
    );
    expect(combinations(neutral, receivers)).toStrictEqual([
      { receiver: 'deltaCare', outcome: 'carrier-constant' },
      { receiver: 'eyeMed', outcome: 'same' },
      { receiver: 'udp', outcome: 'carrier-constant' },
      { receiver: 'willamette', outcome: 'same' },
      { receiver: 'davisVision', outcome: 'same' },
      { receiver: 'metLifeVision', outcome: 'same' },
      { receiver: 'kpWa', outcome: 'same' },
      { receiver: 'kpNw', outcome: 'same' },
      { receiver: 'premera', outcome: 'refused' },
      { receiver: 'uhcMedicare', outcome: 'refused' },
    ]);
  });

  // A pinned value is the scenario's, so every carrier's file carries it.
  it("calls a pinned policy number the scenario's, the same for every carrier", () => {
    const pinnedPolicy = scenario(
      {
        ...neutral,
        id: 'pinned-policy',
        profiles: {
          ...neutral.profiles,
          overrides: { masterPolicyNumber: 'EDIGAMI-OTHER-POLICY' },
        },
      },
      (b) => b.file(file).addSubscriber(person, (m) => m.addCoverage(coverage)),
    );
    expect(pinnedPolicy.build().header.policyNumber).toBe(
      'EDIGAMI-OTHER-POLICY',
    );
    expect(combinations(pinnedPolicy, receivers)).toStrictEqual([
      { receiver: 'deltaCare', outcome: 'same' },
      { receiver: 'eyeMed', outcome: 'same' },
      { receiver: 'udp', outcome: 'same' },
      { receiver: 'willamette', outcome: 'same' },
      { receiver: 'davisVision', outcome: 'same' },
      { receiver: 'metLifeVision', outcome: 'same' },
      { receiver: 'kpWa', outcome: 'same' },
      { receiver: 'kpNw', outcome: 'same' },
      { receiver: 'premera', outcome: 'refused' },
      { receiver: 'uhcMedicare', outcome: 'refused' },
    ]);
  });

  it('calls a carrier that changes anything else different', () => {
    const fussy: ReceiverProfile<'hcaPebb'> = {
      ...deltaCare,
      name: 'fussy',
      values: {
        ...deltaCare.values,
        employmentStatus: { value: 'FT', source: 'test' },
      },
    };
    expect(combinations(neutral, [ump, deltaCare, fussy])).toStrictEqual([
      { receiver: 'deltaCare', outcome: 'carrier-constant' },
      { receiver: 'fussy', outcome: 'differs' },
    ]);
  });

  it('marks a carrier refused when the scenario pins a line it lacks', () => {
    const pinned = scenario({ ...neutral, id: 'pinned' }, (b) =>
      b
        .file(file)
        .addSubscriber(person, (m) =>
          m.addCoverage({ ...coverage, insuranceLine: 'HLT' }),
        ),
    );
    expect(combinations(pinned, receivers)).toStrictEqual([
      { receiver: 'deltaCare', outcome: 'refused' },
      { receiver: 'eyeMed', outcome: 'refused' },
      { receiver: 'udp', outcome: 'refused' },
      { receiver: 'willamette', outcome: 'refused' },
      { receiver: 'davisVision', outcome: 'refused' },
      { receiver: 'metLifeVision', outcome: 'refused' },
      { receiver: 'kpWa', outcome: 'same' },
      { receiver: 'kpNw', outcome: 'same' },
      { receiver: 'premera', outcome: 'refused' },
      { receiver: 'uhcMedicare', outcome: 'refused' },
    ]);
  });

  it('calls a constant plus anything else different', () => {
    const fussyDental: ReceiverProfile<'hcaPebb'> = {
      ...deltaCare,
      name: 'fussyDental',
      values: {
        ...deltaCare.values,
        employmentStatus: { value: 'FT', source: 'test' },
      },
    };
    expect(combinations(neutral, [fussyDental])).toStrictEqual([
      { receiver: 'fussyDental', outcome: 'differs' },
    ]);
  });

  it('skips the receivers of other senders', () => {
    const elsewhere: ReceiverProfile = { ...deltaCare, sender: 'other' };
    expect(combinations(neutral, [elsewhere])).toStrictEqual([]);
  });

  it('rethrows anything but a refused coverage', () => {
    const broken = scenario({ ...neutral, id: 'broken' }, (b) => {
      if (b.profile.values.receiverId !== 'EDIGAMI-UMP') {
        throw new Error('boom');
      }
      b.file(file).addSubscriber(person, (m) => m.addCoverage(coverage));
    });
    expect(() => combinations(broken, receivers)).toThrow('boom');
  });
});

// G3 applied to the registry: a combination that actually differs must be
// committed as its own scenario, with `combinationOf` naming this one. A
// combination that differs only in the carrier's constants is committed for
// exactly one scenario per carrier, unless the carrier receives scenarios of
// its own: their fixtures already show its constants (UMP's REF*38), so one
// committed before them (add-subscriber-alone-udp) may stay, but no more.
describe('the registry', () => {
  const own = scenarios.filter((x) => x.combinationOf === undefined);
  const outcomes = new Map(own.map((s) => [s.id, combinations(s, receivers)]));
  const committedFor = (id: string): string[] =>
    scenarios
      .filter((x) => x.combinationOf === id)
      .map((x) => x.profiles.receiver.name);

  for (const s of own) {
    it(`commits every combination of ${s.id} that actually differs`, () => {
      const found = outcomes.get(s.id) ?? [];
      const outcome = (r: string) => found.find((c) => c.receiver === r);
      const differing = found
        .filter((c) => c.outcome === 'differs')
        .map((c) => c.receiver);
      const committed = committedFor(s.id);
      expect(committed).toStrictEqual(expect.arrayContaining(differing));
      for (const r of committed.filter((x) => !differing.includes(x))) {
        expect(outcome(r)?.outcome, `${s.id} for ${r}`).toBe(
          'carrier-constant',
        );
      }
    });
  }

  const ownReceivers = new Set(own.map((s) => s.profiles.receiver.name));
  // A sender with no scenarios yet has nothing to commit for its carriers.
  const ownSenders = new Set(own.map((s) => s.profiles.sender.name));
  for (const r of receivers
    .filter(hasCarrierConstants)
    .filter((x) => ownSenders.has(x.sender))) {
    const most = 1;
    const least = ownReceivers.has(r.name) ? 0 : 1;
    it(`commits ${least} to ${most} combination(s) that show ${r.name}'s constants`, () => {
      const shown = own.filter(
        (s) =>
          committedFor(s.id).includes(r.name) &&
          outcomes
            .get(s.id)
            ?.some(
              (c) => c.receiver === r.name && c.outcome === 'carrier-constant',
            ),
      );
      expect(shown.length).toBeGreaterThanOrEqual(least);
      expect(shown.length).toBeLessThanOrEqual(most);
    });
  }

  // Premera's plans are for Medicare members only, so of the hcaPebb
  // scenarios it takes only the Medicare retiree, which differs from ump's
  // build only in the carrier's identity.
  it('builds change-subscriber-retire for premera, the same as for ump', () => {
    expect(combinations(changeSubscriberRetire, receivers)).toContainEqual({
      receiver: 'premera',
      outcome: 'same',
    });
  });

  // UnitedHealthcare's plans are for Medicare members too, and its REF*38
  // is a carrier constant, so the retiree is its one committed combination.
  it('builds change-subscriber-retire for uhcMedicare with its constants', () => {
    expect(combinations(changeSubscriberRetire, receivers)).toContainEqual({
      receiver: 'uhcMedicare',
      outcome: 'carrier-constant',
    });
    expect(committedFor('change-subscriber-retire')).toStrictEqual([
      'uhcMedicare',
    ]);
  });

  // Loop 2700 goes to UMP only, and the scenario pins UMP Classic, so
  // every other carrier refuses it: the fixture is UMP's own.
  it('builds change-subscriber-retire-part-d for no carrier but ump', () => {
    expect(
      combinations(changeSubscriberRetirePartD, receivers).map(
        (c) => c.outcome,
      ),
    ).toStrictEqual(hcaReceivers.slice(1).map(() => 'refused'));
  });

  // all-at-once pins UMP's plans and sends loop 2700, so every other
  // carrier refuses it: the fixture is UMP's own.
  it('builds all-at-once for no carrier but ump', () => {
    expect(
      combinations(allAtOnce, receivers).map((c) => c.outcome),
    ).toStrictEqual(hcaReceivers.slice(1).map(() => 'refused'));
  });

  // all-at-once-dental pins HD03 DEN, so only the dental carriers build it.
  // DeltaCare differs only in its REF*38, and Willamette, which has none,
  // not at all: neither is committed.
  it('builds all-at-once-dental for the dental carriers only', () => {
    const outcomes = Object.fromEntries(
      combinations(allAtOnceDental, receivers).map((c) => [
        c.receiver,
        c.outcome,
      ]),
    );
    expect(outcomes).toStrictEqual(
      Object.fromEntries(
        hcaReceivers
          .filter((r) => r.name !== 'udp')
          .map((r) => [
            r.name,
            r.name === 'deltaCare'
              ? 'carrier-constant'
              : r.name === 'willamette'
                ? 'same'
                : 'refused',
          ]),
      ),
    );
  });

  it('names a registered scenario in every combinationOf', () => {
    const ids = new Set(scenarios.map((s) => s.id));
    for (const s of scenarios) {
      if (s.combinationOf !== undefined) {
        expect(ids.has(s.combinationOf), s.id).toBe(true);
      }
    }
  });

  it('builds add-subscriber-alone for every hcaPebb carrier', () => {
    expect(combinations(addSubscriberAlone, receivers)).toStrictEqual([
      { receiver: 'deltaCare', outcome: 'carrier-constant' },
      { receiver: 'eyeMed', outcome: 'same' },
      { receiver: 'udp', outcome: 'carrier-constant' },
      { receiver: 'willamette', outcome: 'same' },
      { receiver: 'davisVision', outcome: 'same' },
      { receiver: 'metLifeVision', outcome: 'same' },
      { receiver: 'kpWa', outcome: 'same' },
      { receiver: 'kpNw', outcome: 'same' },
      { receiver: 'premera', outcome: 'refused' },
      { receiver: 'uhcMedicare', outcome: 'refused' },
    ]);
  });
});
