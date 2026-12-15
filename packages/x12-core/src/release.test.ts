// The release strategy: every published @edigami package shares one version
// (a Changesets "fixed" group), so a caller never has to work out which
// versions go together. A new package that publishes must join the group.
import { readdir, readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const repoDir = new URL('../../../', import.meta.url);
const packagesDir = new URL('packages/', repoDir);
const readJson = async (url: URL) => JSON.parse(await readFile(url, 'utf8'));
const config = await readJson(new URL('.changeset/config.json', repoDir));

/** The name of every package under packages/ that isn't private. */
async function publishedPackages(): Promise<string[]> {
  const names: string[] = [];
  for (const dir of await readdir(packagesDir)) {
    const pkg = await readJson(new URL(`${dir}/package.json`, packagesDir));
    if (pkg.private !== true) names.push(pkg.name);
  }
  return names.sort();
}

describe('release', () => {
  it('finds the published packages', async () => {
    expect(await publishedPackages()).toContain('@edigami/x12-core');
  });

  it('versions every published package together, as one fixed group', async () => {
    expect(config.fixed).toEqual([await publishedPackages()]);
    expect(config.linked).toEqual([]);
  });
});
