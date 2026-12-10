import { describe, expect, it } from 'vitest';
import {
  carrierPlaceholder,
  combinations,
  withoutCarrier,
} from './combinations.ts';
import { plainDate } from './dates.ts';
import { deltaCare } from './profiles/delta-care.ts';
import { eyeMed } from './profiles/eye-med.ts';
import { hcaPebb } from './profiles/hca-pebb.ts';
import { receivers } from './profiles/index.ts';
import type { ReceiverProfile } from './profiles/profile.ts';
import { ump } from './profiles/ump.ts';
import { scenario } from './scenario.ts';
import { addSubscriberAlone } from './scenarios/add-subscriber-alone.ts';
import { scenarios } from './scenarios/index.ts';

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

  it('calls thin carriers the same: they differ only in identity', () => {
    expect(combinations(neutral, receivers)).toStrictEqual([
      { receiver: 'deltaCare', outcome: 'same' },
      { receiver: 'eyeMed', outcome: 'same' },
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
      { receiver: 'deltaCare', outcome: 'same' },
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
// committed as its own scenario, with `combinationOf` naming this one.
describe('the registry', () => {
  for (const s of scenarios.filter((x) => x.combinationOf === undefined)) {
    it(`commits every combination of ${s.id} that actually differs`, () => {
      const committed = scenarios
        .filter((x) => x.combinationOf === s.id)
        .map((x) => x.profiles.receiver.name);
      const differing = combinations(s, receivers)
        .filter((c) => c.outcome === 'differs')
        .map((c) => c.receiver);
      expect(committed.sort()).toStrictEqual(differing.sort());
    });
  }

  it('names a registered scenario in every combinationOf', () => {
    const ids = new Set(scenarios.map((s) => s.id));
    for (const s of scenarios) {
      if (s.combinationOf !== undefined) {
        expect(ids.has(s.combinationOf), s.id).toBe(true);
      }
    }
  });

  it('builds add-subscriber-alone for all three thin-slice carriers', () => {
    expect(combinations(addSubscriberAlone, receivers)).toStrictEqual([
      { receiver: 'deltaCare', outcome: 'same' },
      { receiver: 'eyeMed', outcome: 'same' },
    ]);
  });
});
