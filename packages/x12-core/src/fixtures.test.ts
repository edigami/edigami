// Reads committed fixtures from disk (RFC 00001, Repo changes item 2). Tests
// run on Node.js only, so they may use node:fs/promises; tsconfig.test.json
// gives them Node's types and keeps those types away from the published code.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { type Envelope, parseEnvelopes } from './envelopes.ts';
import { parseSegment, type Segment, splitSegments } from './segments.ts';

const validFolder = fileURLToPath(
  new URL('../../../fixtures/x12/envelope/valid/', import.meta.url),
);

/** The parts of a `.truth.json` sidecar this test checks. */
interface Truth {
  delimiters: { element: string; segment: string };
  interchange: { controlNumber: string };
  groups: {
    controlNumber: string;
    transactionSets: { controlNumber: string; segmentCount: number }[];
  }[];
}

const readFixture = async (id: string) => ({
  x12: await readFile(`${validFolder}${id}.x12`, 'utf8'),
  truth: JSON.parse(
    await readFile(`${validFolder}${id}.truth.json`, 'utf8'),
  ) as Truth,
});

const envelopesIn = (content: readonly (Envelope | Segment)[] = []) =>
  content.filter((item): item is Envelope => 'opener' in item);

describe('envelope fixtures', () => {
  it('finds in one-set-one-line the envelopes its truth file lists', async () => {
    const { x12, truth } = await readFixture('one-set-one-line');
    const { element, segment } = truth.delimiters;

    const interchanges = parseEnvelopes(
      splitSegments(x12, segment).map((s) => parseSegment(s, element)),
    );

    expect(interchanges).toHaveLength(1);
    const [interchange] = envelopesIn(interchanges);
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
  });
});
