// The release strategy: every published @edigami package shares one version
// (a Changesets "fixed" group), so a caller never has to work out which
// versions go together. A new package that publishes must join the group.
import { readdir, readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const repoDir = new URL('../../../', import.meta.url);
const packagesDir = new URL('packages/', repoDir);
const readJson = async (url: URL) => JSON.parse(await readFile(url, 'utf8'));
const config = await readJson(new URL('.changeset/config.json', repoDir));

/** The package.json of every package under packages/ that isn't private. */
async function publishedManifests() {
  const manifests = [];
  for (const dir of await readdir(packagesDir)) {
    const pkg = await readJson(new URL(`${dir}/package.json`, packagesDir));
    if (pkg.private !== true) manifests.push(pkg);
  }
  return manifests;
}

/** The name of every package under packages/ that isn't private. */
async function publishedPackages(): Promise<string[]> {
  return (await publishedManifests()).map((pkg) => pkg.name).sort();
}

describe('release', () => {
  it('finds the published packages', async () => {
    expect(await publishedPackages()).toContain('@edigami/x12-core');
  });

  it('versions every published package together, as one fixed group', async () => {
    expect(config.fixed).toEqual([await publishedPackages()]);
    expect(config.linked).toEqual([]);
  });

  // TypeScript's older `moduleResolution: "node"` ignores `exports` and reads
  // only the top-level `types` and `main`, so the published package.json needs
  // both, pointing at the same files as `exports`.
  it('publishes top-level types and main, for resolvers that ignore exports', async () => {
    for (const pkg of await publishedManifests()) {
      const root = pkg.publishConfig.exports['.'];
      expect({
        name: pkg.name,
        types: pkg.publishConfig.types,
        main: pkg.publishConfig.main,
      }).toEqual({
        name: pkg.name,
        types: root.types,
        main: root.default,
      });
    }
  });
});
