import { describe, expect, it } from 'vitest';
import { sourcesFixture, truthFixture } from './fixtures.ts';
import { hcaPebb } from './profiles/hca-pebb.ts';
import { ump } from './profiles/ump.ts';
import {
  addSubscriberAloneUmpModel,
  addSubscriberAloneModel as sampleModel,
} from './sample-model.ts';
import { scenario } from './scenario.ts';
import { addSubscriberAlone } from './scenarios/add-subscriber-alone.ts';
import { scenarios } from './scenarios/index.ts';
import {
  formatTruth,
  type Truth834,
  truthOf,
  truthSchemaVersion,
} from './truth.ts';

describe('truthOf', () => {
  it('records schema version 1, the scenario, seed, profiles and model', () => {
    const truth = truthOf(addSubscriberAlone);
    expect(truthSchemaVersion).toBe(1);
    expect(truth.schemaVersion).toBe(1);
    expect(truth.scenario).toEqual({
      id: 'add-subscriber-alone',
      description: addSubscriberAlone.description,
      tags: ['addition', 'subscriber', 'changes-only'],
    });
    expect(truth.seed).toBe(0);
    expect(truth.profiles).toEqual({
      sender: 'hcaPebb',
      receiver: 'ump',
      overrides: { employmentStatus: 'FT' },
    });
    // The step 8 oracle: the scenario builds exactly the hand-written model.
    expect(truth.model).toEqual(addSubscriberAloneUmpModel);
  });

  it('records `{}` when the scenario pins nothing, and the seed it was given', () => {
    const plain = scenario(
      {
        id: 'plain',
        description: 'A test-only scenario.',
        tags: [],
        profiles: { sender: hcaPebb, receiver: ump },
        seed: 7,
      },
      () => undefined,
    );
    const truth = truthOf(plain, sampleModel);
    expect(truth.profiles.overrides).toEqual({});
    expect(truth.seed).toBe(7);
    expect(truth.model).toBe(sampleModel);
  });
});

describe('formatTruth', () => {
  it('reads back unchanged', () => {
    for (const s of scenarios) {
      const truth = truthOf(s);
      const read: Truth834 = JSON.parse(formatTruth(truth));
      expect(read).toEqual(truth);
    }
  });

  it('is two-space JSON with one final newline', () => {
    const text = formatTruth(truthOf(addSubscriberAlone));
    expect(text.startsWith('{\n  "schemaVersion": 1,\n  "scenario": {')).toBe(
      true,
    );
    expect(text.endsWith('}\n')).toBe(true);
    expect(text.endsWith('\n\n')).toBe(false);
    expect(text).not.toContain('\r');
  });

  it('writes dates as plain year, month and day', () => {
    const read: Truth834 = JSON.parse(formatTruth(truthOf(addSubscriberAlone)));
    expect(read.model.asOf).toEqual({ year: 2026, month: 12, day: 10 });
  });
});

describe('truthFixture', () => {
  it('sits next to the .x12 file', () => {
    expect(truthFixture(addSubscriberAlone).path).toBe(
      'fixtures/x12/834/005010X220A1/valid/add-subscriber-alone.truth.json',
    );
  });
});

describe('SOURCES.md', () => {
  const sources = sourcesFixture();

  it('sits in the guide folder', () => {
    expect(sources.path).toBe('fixtures/x12/834/005010X220A1/SOURCES.md');
  });

  it('lists every scenario once, as synthetic, with its profiles and seed', () => {
    for (const s of scenarios) {
      const rows = sources.content
        .split('\n')
        .filter((l) => l.startsWith(`| [\`valid/${s.id}.x12\`]`));
      expect(rows, s.id).toHaveLength(1);
      expect(rows[0]).toContain(s.description);
      expect(rows[0]).toContain(
        `\`${s.profiles.sender.name}\` → \`${s.profiles.receiver.name}\``,
      );
      expect(rows[0]).toContain(`| ${s.seed} |`);
      expect(rows[0]).toContain('synthetic, written for edigami');
    }
  });

  it('escapes a pipe in a description', () => {
    const piped = scenario(
      {
        id: 'piped',
        description: 'Uses a | pipe.',
        tags: ['a', 'b'],
        profiles: { sender: hcaPebb, receiver: ump },
      },
      () => undefined,
    );
    expect(sourcesFixture([piped]).content).toContain(
      '| [`valid/piped.x12`](valid/piped.x12) | Uses a \\| pipe. | `a`, `b` | `hcaPebb` → `ump` | 0 | synthetic, written for edigami (scenario `piped`) |',
    );
  });
});
