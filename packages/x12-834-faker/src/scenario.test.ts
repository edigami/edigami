import { describe, expect, it } from 'vitest';
import { isSyntheticSsn } from './identity.ts';
import { hcaPebb } from './profiles/hca-pebb.ts';
import { ump } from './profiles/ump.ts';
import { scenario } from './scenario.ts';
import { scenarios } from './scenarios/index.ts';

describe('scenario', () => {
  const meta = {
    id: 'test-scenario',
    description: 'A test.',
    tags: ['test'],
    profiles: { sender: hcaPebb, receiver: ump },
  };

  it('keeps its metadata', () => {
    const s = scenario(meta, () => undefined);
    expect(s).toMatchObject(meta);
    expect(s.seed).toBe(0);
    expect(scenario({ ...meta, seed: 42 }, () => undefined).seed).toBe(42);
  });

  it('builds with its own seed unless given another', () => {
    const s = scenario({ ...meta, seed: 42 }, (b) =>
      b
        .file({
          asOf: { year: 2026, month: 12, day: 10 },
          time: '0930',
          reference: 'EDIGAMI-0001',
          action: '2',
        })
        .addSubscriber({
          maintenanceType: '021',
          maintenanceReason: '28',
          benefitStatus: 'A',
        }),
    );
    expect(s.build()).toStrictEqual(s.build(42));
    expect(s.build(43)).not.toStrictEqual(s.build(42));
  });

  it('builds on a fresh builder each time', () => {
    let calls = 0;
    const s = scenario(meta, (b) => {
      calls += 1;
      b.file({
        asOf: { year: 2026, month: 12, day: 10 },
        time: '0930',
        reference: 'EDIGAMI-0001',
        action: '2',
      }).addSubscriber({
        maintenanceType: '021',
        maintenanceReason: '28',
        benefitStatus: 'A',
        subscriberId: '900010002',
        name: { last: 'TESTNAME', first: 'TESTBETA' },
        demographics: {
          birthDate: { year: 1985, month: 6, day: 1 },
          gender: 'M',
        },
      });
    });
    // A reused builder would hold two members after the second build.
    expect(s.build().members).toHaveLength(1);
    expect(s.build().members).toHaveLength(1);
    expect(calls).toBe(2);
  });

  it.each(['Add', 'add_subscriber', 'add--x', '-add', ''])(
    'refuses the id %j',
    (id) => {
      expect(() => scenario({ ...meta, id }, () => undefined)).toThrow(
        "isn't kebab case",
      );
    },
  );
});

describe('the registry', () => {
  it('has each id once', () => {
    const ids = scenarios.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('describes and tags every scenario', () => {
    for (const s of scenarios) {
      expect(s.description, s.id).not.toBe('');
      expect(s.tags.length, s.id).toBeGreaterThan(0);
    }
  });

  it('builds every scenario', () => {
    for (const s of scenarios) {
      expect(s.build().members.length, s.id).toBeGreaterThan(0);
    }
  });

  it('uses only synthetic identities, with its own seed and others', () => {
    for (const s of scenarios) {
      for (const seed of [s.seed, 1, 2, 3]) {
        for (const m of s.build(seed).members) {
          expect(m.name.first, s.id).toContain('TEST');
          expect(m.name.last, s.id).toContain('TEST');
          if (m.ssn !== undefined) {
            expect(isSyntheticSsn(m.ssn), s.id).toBe(true);
          }
        }
      }
    }
  });
});
