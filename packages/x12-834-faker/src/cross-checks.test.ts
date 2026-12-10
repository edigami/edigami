// The hand-written cross-check (RFC 00002, decision 10C; plan gap G4): each
// file in cross-checks/index.ts was written by hand from the HCA companion
// guide, without the faker. The faker builds the same case with every field
// pinned, and its output must match the file byte for byte. A mismatch is a
// bug in the builder, renderer or serializer, or in the hand-written file:
// read both against the guide. Never fix it by copying the faker's output
// into the file.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { crossChecks } from './cross-checks/index.ts';
import { handWrittenPaths, scenarioFixture } from './fixtures.ts';
import { base } from './profiles/base.ts';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));

/** The committed file, as bytes decoded one to one. */
function handWritten(path: string): string {
  return readFileSync(`${repoRoot}${path}`, 'latin1');
}

describe('hand-written cross-check files', () => {
  it('has 3 to 5 of them, each under its own id', () => {
    expect(crossChecks.length).toBeGreaterThanOrEqual(3);
    expect(crossChecks.length).toBeLessThanOrEqual(5);
    const ids = crossChecks.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^cross-check-/);
  });

  describe.each(
    crossChecks.map((c, i) => ({ c, path: handWrittenPaths()[i] })),
  )('$c.id', ({ c, path }) => {
    it('matches the faker byte for byte', () => {
      const fixture = scenarioFixture(c);
      expect(fixture.path).toBe(path);
      expect(fixture.content).toBe(handWritten(fixture.path));
    });

    // Every field is pinned, so no seeded default reaches the file.
    it('builds the same bytes for any seed', () => {
      const own = scenarioFixture(c).content;
      for (const seed of [1, 834, 2 ** 32 - 1]) {
        expect(scenarioFixture(c, c.build(seed)).content).toBe(own);
      }
    });

    // ...and no profile value does either.
    it('pins every profile value', () => {
      expect(Object.keys(c.profiles.overrides ?? {}).sort()).toEqual(
        Object.keys(base.values).sort(),
      );
    });

    it('is one segment per line, LF only, printable ASCII', () => {
      const text = handWritten(path ?? '');
      expect(text).toMatch(/^ISA\*[ -~]*~\n([ -~]*~\n)*$/);
    });
  });
});
