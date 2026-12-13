import { readdir, readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { fixtures, handWrittenPaths } from './fixtures.ts';
import { referenceDocs } from './reference.ts';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));

describe('fixtures', () => {
  it('writes .x12 files and sidecars under valid/ or invalid/, each path once', () => {
    const paths = fixtures().map((f) => f.path);
    expect(new Set(paths).size).toBe(paths.length);
    for (const path of paths) {
      expect(path).toMatch(
        /^fixtures\/x12\/(envelope|834\/005010X220A1)\/((valid|invalid)\/[a-z0-9-]+\.(x12|truth\.json|error\.json)|SOURCES\.md)$/,
      );
    }
  });

  it('gives every .x12 file in valid/ a .truth.json, and nothing else', () => {
    const paths = fixtures().map((f) => f.path);
    // The hand-written files get a truth sidecar too, written by the faker.
    const x12 = [...paths, ...handWrittenPaths()].filter((p) =>
      p.endsWith('.x12'),
    );
    const truth = paths.filter((p) => p.endsWith('.truth.json'));
    expect([...truth].sort()).toEqual(
      x12
        .filter((p) => p.includes('/valid/'))
        .map((p) => p.replace(/\.x12$/, '.truth.json'))
        .sort(),
    );
  });

  it('never writes a hand-written file', () => {
    const paths = new Set(fixtures().map((f) => f.path));
    expect(handWrittenPaths().length).toBeGreaterThanOrEqual(3);
    for (const path of handWrittenPaths()) {
      expect(paths.has(path), path).toBe(false);
    }
  });

  it('gives every .x12 file in invalid/ a .error.json, and nothing else', () => {
    const paths = fixtures().map((f) => f.path);
    const x12 = paths.filter((p) => p.endsWith('.x12'));
    const errors = paths.filter((p) => p.endsWith('.error.json'));
    expect(errors.length).toBeGreaterThan(0);
    expect(errors).toEqual(
      x12
        .filter((p) => p.includes('/invalid/'))
        .map((p) => p.replace(/\.x12$/, '.error.json')),
    );
  });

  // RFC 00001: a file that isn't listed in SOURCES.md doesn't belong in
  // fixtures/. Every listed file is one `pnpm fixtures` writes or a
  // hand-written cross-check file, so this also catches a stale file left
  // behind by a renamed scenario.
  it('has no file under fixtures/ that `pnpm fixtures` does not write', async () => {
    const written = new Set([
      ...fixtures().map((f) => f.path),
      ...handWrittenPaths(),
    ]);
    const paths = (
      await readdir(`${repoRoot}fixtures`, { recursive: true })
    ).map((p) => `fixtures/${String(p).replaceAll('\\', '/')}`);
    const isFile = await Promise.all(
      paths.map(async (p) => (await stat(`${repoRoot}${p}`)).isFile()),
    );
    const onDisk = paths
      .filter((_, i) => isFile[i])
      .filter((p) => p !== 'fixtures/README.md');
    expect(onDisk.filter((p) => !written.has(p))).toEqual([]);
  });

  it('builds the same bytes every time', () => {
    expect(fixtures()).toEqual(fixtures());
  });

  // The drift check in CI (`pnpm fixtures && git diff --exit-code`) catches
  // the same thing; this test catches it in `pnpm test` too.
  it('matches the committed files: run `pnpm fixtures` after a change', async () => {
    for (const fixture of [...fixtures(), ...referenceDocs()]) {
      const committed = await readFile(`${repoRoot}${fixture.path}`, 'utf8');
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
      'REF',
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
    expect(lines).toContain('REF*38*EDIGAMI-UMP-POLICY~');
    expect(lines).toContain('SE*15*0001~');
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
