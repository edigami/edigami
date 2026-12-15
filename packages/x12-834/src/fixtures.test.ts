// The valid 834 fixtures, read from disk (RFC 00003, decisions 8 and 9):
// each parses with no issue, matches its `.truth.json` on the key facts (the
// plan's G3), and matches its `.expected.json` snapshot.
//
// The snapshot is written by `toMatchFileSnapshot`, reviewed by hand before
// its first commit, and updated with `vitest -u` when a fixture's bytes
// change. On CI (`CI` set, as GitHub Actions does), Vitest doesn't write a
// missing snapshot: the test fails, so no fixture lands without one.
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { PlainDate, Truth834 } from '@edigami/x12-834-faker';
import { describe, expect, it } from 'vitest';
import type { BenefitEnrollment } from './model.ts';
import { tryParse } from './parse.ts';

const validFolder = fileURLToPath(
  new URL('../../../fixtures/x12/834/005010X220A1/valid/', import.meta.url),
);

/** Every valid 834 fixture: a test below checks none is missing. */
const fixtureIds = [
  'add-dependent-to-subscriber',
  'add-subscriber-alone',
  'add-subscriber-alone-delta-care',
  'add-subscriber-alone-udp',
  'add-subscriber-signature-date',
  'add-subscriber-with-dependents',
  'add-subscriber-with-partner-and-foster-child',
  'all-at-once',
  'all-at-once-dental',
  'cancel-subscriber',
  'change-dependent-disability',
  'change-subscriber-cobra',
  'change-subscriber-mailing-address',
  'change-subscriber-name',
  'change-subscriber-plan',
  'change-subscriber-retire',
  'change-subscriber-retire-part-d',
  'change-subscriber-retire-uhc-medicare',
  'cross-check-add-family-dental',
  'cross-check-audit-two-households',
  'cross-check-correct-dependent-identity',
  'cross-check-terminate-vision-involuntary',
  'monthly-audit',
  'terminate-dependent',
  'terminate-spouse-death',
  'terminate-spouse-divorce',
  'terminate-subscriber',
];

it('lists every valid fixture on disk', async () => {
  const onDisk = (await readdir(validFolder))
    .filter((name) => name.endsWith('.x12'))
    .map((name) => name.slice(0, -'.x12'.length));
  expect(fixtureIds).toEqual(onDisk.sort());
});

/** The facts of one file that the truth and the parsed model must share. */
interface KeyFacts {
  reference: string;
  action: string;
  members: {
    subscriber: boolean;
    relationship: string;
    maintenanceType: string;
    maintenanceReason: string;
    benefitStatus: string;
    subscriberId: string;
    name: object;
    birthDate: string | undefined;
    coverages: {
      maintenanceType: string;
      insuranceLine: string;
      plan: string | undefined;
      coverageLevel: string | undefined;
      start: unknown;
      end: unknown;
    }[];
  }[];
}

/** The faker's `PlainDate` as the ISO string the parser gives. */
const iso = (date: PlainDate) =>
  `${String(date.year).padStart(4, '0')}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`;

/**
 * The truth adapter: the key facts of a `.truth.json` model. It maps the
 * faker's `PlainDate` to an ISO string, and nothing else: every other field
 * already has the parser's name and shape.
 */
const factsOfTruth = ({ model }: Truth834): KeyFacts => ({
  reference: model.header.reference,
  action: model.header.action,
  members: model.members.map((m) => ({
    subscriber: m.subscriber,
    relationship: m.relationship,
    maintenanceType: m.maintenanceType,
    maintenanceReason: m.maintenanceReason,
    benefitStatus: m.benefitStatus,
    subscriberId: m.subscriberId,
    name: m.name,
    birthDate: iso(m.demographics.birthDate),
    coverages: m.coverages.map((c) => ({
      maintenanceType: c.maintenanceType,
      insuranceLine: c.insuranceLine,
      plan: c.plan,
      coverageLevel: c.coverageLevel,
      start: iso(c.start),
      end: c.end && iso(c.end),
    })),
  })),
});

/** The same key facts, from what `tryParse` read. */
const factsOfModel = (set: BenefitEnrollment): KeyFacts => ({
  reference: set.header.reference,
  action: set.header.action,
  members: set.members.map((m) => ({
    subscriber: m.subscriber,
    relationship: m.relationship,
    maintenanceType: m.maintenanceType,
    maintenanceReason: m.maintenanceReason,
    benefitStatus: m.benefitStatus,
    subscriberId: m.subscriberId,
    name: m.name,
    birthDate: m.demographics?.birthDate,
    coverages: m.coverages.map((c) => ({
      maintenanceType: c.maintenanceType,
      insuranceLine: c.insuranceLine,
      plan: c.plan,
      coverageLevel: c.coverageLevel,
      start: c.start,
      end: c.end,
    })),
  })),
});

describe.each(fixtureIds)('valid fixture %s', (id) => {
  const read = async () => {
    const x12 = await readFile(`${validFolder}${id}.x12`, 'utf8');
    const truth = JSON.parse(
      await readFile(`${validFolder}${id}.truth.json`, 'utf8'),
    ) as Truth834;
    return { result: tryParse(x12), truth };
  };

  it('parses with no issue, into one transaction set that matches its truth', async () => {
    const { result, truth } = await read();
    expect(result.issues).toEqual([]);
    expect(result.value.transactionSets).toHaveLength(1);
    const [set] = result.value.transactionSets;
    if (set === undefined) throw new Error('no transaction set');
    expect(factsOfModel(set)).toEqual(factsOfTruth(truth));
  });

  it('matches its .expected.json snapshot', async () => {
    const { result } = await read();
    await expect(`${JSON.stringify(result, null, 2)}\n`).toMatchFileSnapshot(
      `${validFolder}${id}.expected.json`,
    );
  });
});
