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
import {
  defaultDelimiters,
  linePerSegment,
  type PlainDate,
  propertySeedCount,
  render834,
  scenarios,
  seedsIn,
  serialize,
  type Truth834,
  truthOf,
} from '@edigami/x12-834-faker';
import { describe, expect, it } from 'vitest';
import type { BenefitEnrollment } from './model.ts';
import { tryParse } from './parse.ts';

const validFolder = fileURLToPath(
  new URL('../../../fixtures/x12/834/005010X220A1/valid/', import.meta.url),
);
const invalidFolder = fileURLToPath(
  new URL('../../../fixtures/x12/834/005010X220A1/invalid/', import.meta.url),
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
  'apex-add-subscriber',
  'bci-add-subscriber',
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
  'ihcp-add-subscriber',
  'monthly-audit',
  'terminate-dependent',
  'terminate-spouse-death',
  'terminate-spouse-divorce',
  'terminate-subscriber',
  'wahbe-add-subscriber',
  'wahbe-reinstate-subscriber',
];

it('lists every valid fixture on disk', async () => {
  const onDisk = (await readdir(validFolder))
    .filter((name) => name.endsWith('.x12'))
    .map((name) => name.slice(0, -'.x12'.length));
  expect(fixtureIds).toEqual(onDisk.sort());
});

/**
 * A fixture's text with the segments `added` put in, before the first
 * segment whose ID is in `before` that follows the first segment starting
 * `after`, and SE01 raised to count them. The faker writes one segment a
 * line, so a line is a segment.
 */
const withAdded = (
  x12: string,
  after: string,
  before: readonly string[],
  added: readonly string[],
) => {
  const lines = x12.split('\n');
  const start = lines.findIndex((line) => line.startsWith(after));
  const at = lines.findIndex(
    (line, index) =>
      index > start && before.some((id) => line.startsWith(`${id}*`)),
  );
  if (start === -1 || at === -1) throw new Error(`no place after ${after}`);
  lines.splice(at, 0, ...added.map((segment) => `${segment}~`));
  return lines
    .map((line) =>
      line.replace(/^SE\*(\d+)/, (_, count: string) => {
        return `SE*${Number(count) + added.length}`;
      }),
    )
    .join('\n');
};

// Decision 6: no fixture has a loop v1 recognizes but doesn't read, so these
// add some, in memory, to the first member of a valid fixture. Each is one
// unsupported-loop issue, and the model is the same as without it.
describe('a valid fixture with loops it does not read, added in memory', () => {
  const id = 'add-subscriber-with-dependents';

  it.each([
    {
      loops: ['2100E', '2100F', '2100G', '2100H'],
      after: 'INS*',
      before: ['DSB', 'HD'],
      added: [
        'NM1*M8*2*EDIGAMI TEST SCHOOL',
        'NM1*S3*1*TESTNAME*TESTBETA',
        'NM1*QD*1*TESTNAME*TESTGAMMA',
        'NM1*45*1*TESTNAME*TESTDELTA',
      ],
    },
  ])(
    'skips loops $loops with one issue each',
    async ({ loops, after, before, added }) => {
      const x12 = await readFile(`${validFolder}${id}.x12`, 'utf8');
      const { value, issues } = tryParse(withAdded(x12, after, before, added));
      expect(issues).toEqual(
        loops.map((loop) =>
          expect.objectContaining({ kind: 'unsupported-loop', loop }),
        ),
      );
      expect(value).toEqual(tryParse(x12).value);
    },
  );
});

// Loop 2100D with every segment the spec allows, twice, in memory: the apex
// fixture sends only NM1*36 and PER (APEX-1.1 p.11), while pyx12 also
// allows the employer's N3 and N4, and up to three employers.
it('reads loop 2100D with all its segments, added in memory', async () => {
  const x12 = await readFile(
    `${validFolder}add-subscriber-with-dependents.x12`,
    'utf8',
  );
  const { issues } = tryParse(
    withAdded(
      x12,
      'INS*',
      ['DSB', 'HD'],
      [
        'NM1*36*2*EDIGAMI TEST EMPLOYER',
        'PER*EP**TE*3605550100',
        'N3*200 TEST ST',
        'N4*OLYMPIA*WA*98501',
        'NM1*36*2*EDIGAMI SECOND EMPLOYER',
      ],
    ),
  );
  expect(issues).toEqual([]);
});

// Loop 2310 with every segment the spec allows, in memory: the ihcp fixture
// sends only LX and NM1*P3, while Idaho also lists N3, N4, PER and PLA
// (BCI-1.3 pp.19–21).
it('reads a loop 2310 with all its segments, added in memory', async () => {
  const x12 = await readFile(
    `${validFolder}add-subscriber-with-dependents.x12`,
    'utf8',
  );
  const { issues } = tryParse(
    withAdded(
      x12,
      'HD*',
      ['HD', 'LS', 'INS', 'SE'],
      [
        'LX*1',
        'NM1*P3*1*TESTNAME*TESTEPSILON****XX*EDIGAMI-NPI*25',
        'N3*400 TEST ST',
        'N4*BOISE*ID*83702',
        'PER*IC**TE*2085550100',
        'PLA*2*1P*20270101**AI',
      ],
    ),
  );
  expect(issues).toEqual([]);
});

// Loops 2320 and 2330 with every segment the spec allows, in memory: the
// apex fixture sends only COB, DTP*344 and NM1*IN, while Indiana also sends
// REF (IHCP-6.8 p.39) and pyx12 allows the other insurer's N3, N4 and PER.
it('reads loops 2320 and 2330 with all their segments, added in memory', async () => {
  const x12 = await readFile(
    `${validFolder}add-subscriber-with-dependents.x12`,
    'utf8',
  );
  const { issues } = tryParse(
    withAdded(
      x12,
      'HD*',
      ['HD', 'LS', 'INS', 'SE'],
      [
        'COB*P*EDIGAMI-OTHER-POLICY*1',
        'REF*6P*EDIGAMI-OTHER-GROUP',
        'DTP*344*D8*20250101',
        'DTP*345*D8*20261231',
        'NM1*IN*2*EDIGAMI OTHER PAYER',
        'N3*300 TEST ST',
        'N4*INDIANAPOLIS*IN*46204',
        'PER*IC**TE*3175550100',
        'COB*U**5',
      ],
    ),
  );
  expect(issues).toEqual([]);
});

/** The facts of one file that the truth and the parsed model must share. */
interface KeyFacts {
  reference: string;
  action: string;
  brokers: object[] | undefined;
  members: {
    subscriber: boolean;
    relationship: string;
    maintenanceType: string;
    maintenanceReason: string;
    benefitStatus: string;
    subscriberId: string;
    name: object;
    contact: object[] | undefined;
    income: object | undefined;
    amounts: object[] | undefined;
    health: object | undefined;
    languages: object[] | undefined;
    employers: object[] | undefined;
    birthDate: string | undefined;
    coverages: {
      maintenanceType: string;
      insuranceLine: string;
      plan: string | undefined;
      coverageLevel: string | undefined;
      start: unknown;
      end: unknown;
      amounts: object[] | undefined;
      providers: object[] | undefined;
      otherInsurance: object[] | undefined;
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
  brokers: model.brokers?.map((b) => ({ ...b })),
  members: model.members.map((m) => ({
    subscriber: m.subscriber,
    relationship: m.relationship,
    maintenanceType: m.maintenanceType,
    maintenanceReason: m.maintenanceReason,
    benefitStatus: m.benefitStatus,
    subscriberId: m.subscriberId,
    name: m.name,
    contact: m.contact && [...m.contact],
    income: m.income && { ...m.income },
    amounts: m.amounts?.map((a) => ({ ...a })),
    health: m.health && { ...m.health },
    languages: m.languages?.map((l) => ({ ...l })),
    employers: m.employer && [
      {
        name: m.employer.name,
        contact: m.employer.phone && [{ type: 'TE', number: m.employer.phone }],
      },
    ],
    birthDate: iso(m.demographics.birthDate),
    coverages: m.coverages.map((c) => ({
      maintenanceType: c.maintenanceType,
      insuranceLine: c.insuranceLine,
      plan: c.plan,
      coverageLevel: c.coverageLevel,
      start: iso(c.start),
      end: c.end && iso(c.end),
      amounts: c.amounts?.map((a) => ({ ...a })),
      providers: c.provider && [{ ...c.provider }],
      otherInsurance: c.otherInsurance?.map(({ insurer, ...o }) => ({
        ...o,
        start: o.start && iso(o.start),
        end: o.end && iso(o.end),
        insurers: insurer && [{ ...insurer }],
      })),
    })),
  })),
});

/** The same key facts, from what `tryParse` read. */
// The faker writes only N1*BO and NM1*P3, so its truth has no `role`, and
// one provider per coverage at most. Its other insurer is always an
// organization with no ID or address, and one per policy at most. Its ICM
// has only ICM01 and ICM02, its HLH only HLH01, and its LUI only LUI01
// `LE`, LUI02 and LUI04. Its employer is one organization, with a name and
// at most a phone number.
const factsOfModel = (set: BenefitEnrollment): KeyFacts => ({
  reference: set.header.reference,
  action: set.header.action,
  brokers: set.brokers?.map(({ role: _, ...broker }) => broker),
  members: set.members.map((m) => ({
    subscriber: m.subscriber,
    relationship: m.relationship,
    maintenanceType: m.maintenanceType,
    maintenanceReason: m.maintenanceReason,
    benefitStatus: m.benefitStatus,
    subscriberId: m.subscriberId,
    name: m.name,
    contact: m.contact && [...m.contact],
    income: m.income && {
      frequency: m.income.frequency,
      amount: m.income.amount,
    },
    amounts: m.amounts?.map((a) => ({ ...a })),
    health: m.health && { code: m.health.code },
    languages: m.languages?.map(({ code, use }) => ({ code, use })),
    employers: m.employers?.map(({ name, contact }) => ({ name, contact })),
    birthDate: m.demographics?.birthDate,
    coverages: m.coverages.map((c) => ({
      maintenanceType: c.maintenanceType,
      insuranceLine: c.insuranceLine,
      plan: c.plan,
      coverageLevel: c.coverageLevel,
      start: c.start,
      end: c.end,
      amounts: c.amounts?.map((a) => ({ ...a })),
      providers: c.providers?.map(
        ({ entityType, name, idQualifier, id, relationship }) => ({
          entityType,
          name,
          idQualifier,
          id,
          relationship,
        }),
      ),
      otherInsurance: c.otherInsurance?.map(({ insurers, ...o }) => ({
        ...o,
        insurers: insurers?.map(({ entity, name }) => ({ entity, name })),
      })),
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

/** The part of an invalid fixture's `.error.json` sidecar this test checks. */
interface Sidecar {
  error: {
    kind: string;
    segment: string;
    element?: string;
    expected: string;
    actual: string;
  };
}

/** Every invalid 834 fixture: a test below checks none is missing. */
const invalidFixtureIds = [
  'invalid-code-bgn08',
  'invalid-code-dmg03-dependent',
  'invalid-code-hd03-second-coverage',
  'invalid-code-ins03',
  'unknown-segment-clm-in-dependent',
  'unknown-segment-in-header',
  'unknown-segment-in-member',
];

it('lists every invalid fixture on disk', async () => {
  const onDisk = (await readdir(invalidFolder))
    .filter((name) => name.endsWith('.x12'))
    .map((name) => name.slice(0, -'.x12'.length));
  expect(invalidFixtureIds).toEqual(onDisk.sort());
});

// RFC 00003, decision 5: the sidecar names one value the guide allows, as
// `expected`; the parser lists them all, as `allowed`, so `expected` must be
// one of them.
it.each(invalidFixtureIds)(
  'gives invalid fixture %s exactly the one issue its sidecar names',
  async (id) => {
    const x12 = await readFile(`${invalidFolder}${id}.x12`, 'utf8');
    const { error } = JSON.parse(
      await readFile(`${invalidFolder}${id}.error.json`, 'utf8'),
    ) as Sidecar;

    const { issues } = tryParse(x12);

    expect(issues).toHaveLength(1);
    const [issue] = issues;
    expect({
      kind: issue?.kind,
      segment: issue?.segment,
      element: issue?.element,
      actual: issue?.actual,
    }).toEqual({
      kind: error.kind,
      segment: error.segment,
      element: error.element,
      actual: error.actual,
    });
    expect(issue?.allowed).toContain(error.expected);
  },
);

// Decision 9, many seeds: every scenario the faker registers, built with
// seeds 1 to `propertySeedCount` (the seeds its own many-seed test and pyx12
// check on every pull request), parses with no issue and matches its truth.
describe.each(scenarios)('scenario $id, built with many seeds', (scenario) => {
  it(`parses seeds 1 to ${propertySeedCount} with no issue, each matching its truth`, () => {
    for (const seed of seedsIn({ from: 1, count: propertySeedCount })) {
      // One build for both: the file as `seededFixture` lays it out, and its
      // truth.
      const model = scenario.build(seed);
      const truth = truthOf(scenario, model);
      const x12 = serialize(
        render834(model),
        defaultDelimiters,
        linePerSegment,
      );
      const { value, issues } = tryParse(x12);
      expect({ seed, issues }).toEqual({ seed, issues: [] });
      expect(value.transactionSets).toHaveLength(1);
      const [set] = value.transactionSets;
      if (set === undefined)
        throw new Error(`seed ${seed}: no transaction set`);
      expect({ seed, facts: factsOfModel(set) }).toEqual({
        seed,
        facts: factsOfTruth(truth),
      });
    }
  });
});
