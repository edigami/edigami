import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const packageDir = new URL('../', import.meta.url);
const pkg = JSON.parse(
  readFileSync(new URL('package.json', packageDir), 'utf8'),
);

const dependencyFields = [
  'dependencies',
  'devDependencies',
  'peerDependencies',
  'optionalDependencies',
] as const;

describe('@edigami/x12-834-faker package', () => {
  it('is private, so it is never published to npm', () => {
    expect(pkg.private).toBe(true);
  });

  it('has no jsr.json, so it is never published to JSR', () => {
    expect(existsSync(new URL('jsr.json', packageDir))).toBe(false);
  });

  // RFC 00002: the faker must not share code with the parsers it tests, or a
  // bug in shared code would hide itself. Biome's noRestrictedImports covers
  // imports; this covers dependencies.
  it('depends on no other @edigami package', () => {
    const edigamiDeps = dependencyFields.flatMap((field) =>
      Object.keys(pkg[field] ?? {})
        .filter((name) => name.startsWith('@edigami/'))
        .map((name) => `${field}: ${name}`),
    );
    expect(edigamiDeps).toEqual([]);
  });
});
