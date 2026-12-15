// Reads committed fixtures from disk (RFC 00001, Repo changes item 2). Tests
// run on Node.js only, so they may use node:fs/promises; tsconfig.test.json
// gives them Node's types and keeps those types away from the published code.
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { type Envelope, parseEnvelopes } from './envelopes.ts';
import { type PositionedSegment, readSegments } from './reader.ts';

const fixturesFolder = fileURLToPath(
  new URL('../../../fixtures/x12/', import.meta.url),
);
const envelopeFolder = `${fixturesFolder}envelope/valid/`;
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

const parseFixture = async (folder: string, id: string) => {
  const x12 = await readFile(`${folder}${id}.x12`, 'utf8');
  return parseEnvelopes(
    [...readSegments([x12])].filter((item) => item.type === 'segment'),
  );
};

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
      // ISA13, GS06, ST02 and SE01.
      expect(interchange?.opener.elements[12]).toBe(
        truth.interchange.controlNumber,
      );
      expect(
        envelopesIn(interchange?.content).map((group) => ({
          controlNumber: group.opener.elements[5],
          transactionSets: envelopesIn(group.content).map((transactionSet) => ({
            controlNumber: transactionSet.opener.elements[1],
            segmentCount: Number(transactionSet.closer?.elements[0]),
          })),
        })),
      ).toEqual(
        truth.groups.map((group) => ({
          controlNumber: group.controlNumber,
          transactionSets: group.transactionSets.map((set) => ({
            controlNumber: set.controlNumber,
            segmentCount: set.segmentCount,
          })),
        })),
      );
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
