import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { fixtures } from './fixtures.ts';
import { referenceDocs } from './reference.ts';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));

describe('fixtures', () => {
  it('writes .x12 files under a valid/ or invalid/ folder, each path once', () => {
    const paths = fixtures().map((f) => f.path);
    expect(new Set(paths).size).toBe(paths.length);
    for (const path of paths) {
      expect(path).toMatch(
        /^fixtures\/x12\/(envelope|834\/005010X220A1)\/(valid|invalid)\/[a-z0-9-]+\.x12$/,
      );
    }
  });

  it('builds the same bytes every time', () => {
    expect(fixtures()).toEqual(fixtures());
  });

  // The drift check in CI (`pnpm fixtures && git diff --exit-code`) catches
  // the same thing; this test catches it in `pnpm test` too.
  it('matches the committed files: run `pnpm fixtures` after a change', () => {
    for (const fixture of [...fixtures(), ...referenceDocs()]) {
      const committed = readFileSync(`${repoRoot}${fixture.path}`, 'utf8');
      expect(committed, fixture.path).toBe(fixture.content);
    }
  });
});

describe('add a subscriber alone', () => {
  const fixture = fixtures().find((f) =>
    f.path.endsWith('/add-subscriber-alone.x12'),
  );
  const lines = fixture?.content.split('\n') ?? [];

  it('is one 834 in one group, one segment per line', () => {
    expect(lines.map((l) => l.split('*')[0])).toEqual([
      'ISA',
      'GS',
      'ST',
      'BGN',
      'N1',
      'N1',
      'INS',
      'REF',
      'REF',
      'NM1',
      'N3',
      'N4',
      'DMG',
      'HD',
      'DTP',
      'SE',
      'GE',
      'IEA',
      '', // after the final newline
    ]);
    expect(lines).toContain('ST*834*0001*005010X220A1~');
    expect(lines).toContain('SE*14*0001~');
  });

  it('dates the envelope and BGN from asOf, not the clock', () => {
    expect(lines[0]).toContain('*261210*0930*');
    expect(lines[1]).toContain('*20261210*0930*');
    expect(lines[3]).toBe('BGN*00*EDIGAMI-0001*20261210*0930****2~');
  });

  it('uses only synthetic identities', () => {
    expect(fixture?.content).toContain(
      'NM1*IL*1*TESTNAME*TESTALPHA****34*900010001~',
    );
    // Every ID in the envelope and the N1 loops is a placeholder.
    for (const line of lines.filter((l) => /^(GS|N1)\*/.test(l))) {
      expect(line).toMatch(/EDIGAMI-/);
    }
  });
});
