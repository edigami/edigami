import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const packageDir = new URL('../', import.meta.url);

describe('@edigami/x12-834-faker package', () => {
  it('is private, so it is never published to npm', () => {
    const pkg = JSON.parse(
      readFileSync(new URL('package.json', packageDir), 'utf8'),
    );
    expect(pkg.private).toBe(true);
  });

  it('has no jsr.json, so it is never published to JSR', () => {
    expect(existsSync(new URL('jsr.json', packageDir))).toBe(false);
  });
});
