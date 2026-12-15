// Reads committed fixtures from disk (RFC 00001, Repo changes item 2). Tests
// run on Node.js only, so they may use node:fs/promises; tsconfig.test.json
// gives them Node's types and keeps those types away from the published code.
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  type Envelope,
  parseEnvelopes,
  standardEnvelopeSpecs,
} from './envelopes.ts';
import { type PositionedSegment, readSegments } from './reader.ts';

const fixturesFolder = fileURLToPath(
  new URL('../../../fixtures/x12/', import.meta.url),
);
const envelopeFolder = `${fixturesFolder}envelope/valid/`;
const invalidEnvelopeFolder = `${fixturesFolder}envelope/invalid/`;
const benefitEnrollmentFolder = `${fixturesFolder}834/005010X220A1/valid/`;

/** The IDs of the valid fixtures in `folder`, from their `.x12` files. */
const idsIn = async (folder: string) =>
  (await readdir(folder))
    .filter((name) => name.endsWith('.x12'))
    .map((name) => name.slice(0, -'.x12'.length))
    .sort();

/** The parts of a `.truth.json` sidecar this test checks. */
interface Truth {
  interchange: { controlNumber: string };
  groups: {
    controlNumber: string;
    transactionSets: { controlNumber: string; segmentCount: number }[];
  }[];
}

/** The fixture's envelopes, with the reader's issues and then the envelopes'. */
const parseFixture = async (folder: string, id: string) => {
  const x12 = await readFile(`${folder}${id}.x12`, 'utf8');
  const items = [...readSegments([x12])];
  const { value, issues } = parseEnvelopes(
    items.filter((item) => item.type === 'segment'),
    standardEnvelopeSpecs,
    x12.length,
  );
  return {
    value,
    issues: [
      ...items.flatMap((item) => (item.type === 'issue' ? [item.issue] : [])),
      ...issues,
    ],
  };
};

/** The parts of an `.error.json` sidecar this test checks. */
interface Sidecar {
  error: {
    kind: string;
    segment: string;
    element?: string;
    expected: string | number;
    actual: string | number;
  };
}

const envelopesIn = (content: readonly (Envelope | PositionedSegment)[] = []) =>
  content.filter((item): item is Envelope => 'opener' in item);

describe('envelope fixtures', async () => {
  it.each(await idsIn(envelopeFolder))(
    'finds in %s the envelopes its truth file lists',
    async (id) => {
      const truth = JSON.parse(
        await readFile(`${envelopeFolder}${id}.truth.json`, 'utf8'),
      ) as Truth;

      const { value, issues } = await parseFixture(envelopeFolder, id);

      expect(issues).toEqual([]);
      expect(value).toHaveLength(1);
      const [interchange] = envelopesIn(value);
      // ISA13 and IEA02, IEA01, GS06 and GE02, GE01, ST02 and SE02, SE01.
      const { controlNumber } = truth.interchange;
      expect(interchange?.opener.elements[12]).toBe(controlNumber);
      expect(interchange?.closer?.elements.slice(0, 2)).toEqual([
        String(truth.groups.length),
        controlNumber,
      ]);
      expect(
        envelopesIn(interchange?.content).map((group) => ({
          controlNumber: group.opener.elements[5],
          closer: group.closer?.elements.slice(0, 2),
          transactionSets: envelopesIn(group.content).map((transactionSet) => ({
            controlNumber: transactionSet.opener.elements[1],
            closer: transactionSet.closer?.elements.slice(0, 2),
          })),
        })),
      ).toEqual(
        truth.groups.map((group) => ({
          controlNumber: group.controlNumber,
          closer: [String(group.transactionSets.length), group.controlNumber],
          transactionSets: group.transactionSets.map((set) => ({
            controlNumber: set.controlNumber,
            closer: [String(set.segmentCount), set.controlNumber],
          })),
        })),
      );
    },
  );
});

describe('invalid envelope fixtures', async () => {
  const ids = await idsIn(invalidEnvelopeFolder);

  it('are all 16 found', () => {
    expect(ids).toHaveLength(16);
  });

  it.each(ids)(
    'gives %s exactly the one issue its sidecar names',
    async (id) => {
      const { error } = JSON.parse(
        await readFile(`${invalidEnvelopeFolder}${id}.error.json`, 'utf8'),
      ) as Sidecar;

      const { issues } = await parseFixture(invalidEnvelopeFolder, id);

      expect(issues).toHaveLength(1);
      const [issue] = issues;
      expect({
        kind: issue?.kind,
        segment: issue?.segment,
        element: issue?.element,
      }).toEqual({
        kind: error.kind,
        segment: error.segment,
        element: error.element,
      });
      // RFC 00003, decision 5: for truncated, only the cut file's length.
      if (error.kind === 'truncated') {
        expect(issue?.actual).toBe(error.actual);
      } else {
        expect([issue?.expected, issue?.actual]).toEqual([
          error.expected,
          error.actual,
        ]);
      }
    },
  );
});

describe('valid 834 fixtures', async () => {
  it.each(await idsIn(benefitEnrollmentFolder))(
    'nests %s with no issue',
    async (id) => {
      const { value, issues } = await parseFixture(benefitEnrollmentFolder, id);

      expect(issues).toEqual([]);
      expect(value.map((envelope) => envelope.spec.name)).toEqual([
        'interchange',
      ]);
    },
  );
});
