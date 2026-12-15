import { execFile } from 'node:child_process';
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';

const packageDir = new URL('../', import.meta.url);
const repoDir = new URL('../../', packageDir);
const readJson = async (name: string) =>
  JSON.parse(await readFile(new URL(name, packageDir), 'utf8'));
const pkg = await readJson('package.json');
const jsr = await readJson('jsr.json');

/**
 * Lints each file of `files` (repo path to source) with the repo's Biome
 * config, in a temporary folder so the source tree is never touched, and
 * returns Biome's output. Biome's stdin mode prints no diagnostics, so the
 * files must exist on disk.
 */
async function lint(files: Record<string, string>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'edigami-lint-'));
  try {
    await copyFile(new URL('biome.json', repoDir), join(dir, 'biome.json'));
    for (const [path, source] of Object.entries(files)) {
      await mkdir(join(dir, path, '..'), { recursive: true });
      await writeFile(join(dir, path), source);
    }
    const biome = fileURLToPath(
      new URL('node_modules/@biomejs/biome/bin/biome', repoDir),
    );
    const args = [biome, 'lint', '--vcs-enabled=false', '.'];
    try {
      const { stdout, stderr } = await promisify(execFile)(
        process.execPath,
        args,
        { cwd: dir },
      );
      return `${stdout}${stderr}`;
    } catch (error) {
      const { stdout, stderr } = error as { stdout: string; stderr: string };
      return `${stdout}${stderr}`;
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

// RFC 00003, decision 9 and the plan's G5: the faker builds test files, so
// it is a devDependency, and nothing published may import it.
describe('@edigami/x12-834 and the faker', () => {
  it('has the faker as a devDependency only', () => {
    expect(pkg.devDependencies['@edigami/x12-834-faker']).toBe('workspace:*');
    expect(pkg.dependencies['@edigami/x12-834-faker']).toBeUndefined();
  });

  it('publishes no test file to npm or JSR', () => {
    expect(pkg.files).toEqual(['dist']);
    expect(jsr.publish.exclude).toContain('src/**/*.test.ts');
  });

  it('publishes the README to JSR, as npm always does', () => {
    expect(jsr.publish.include).toContain('README.md');
  });

  it('publishes the README examples nowhere', () => {
    // npm gets only dist/, which tsdown builds from src/index.ts alone.
    expect(jsr.publish.exclude).toContain('src/examples/**');
  });

  it('refuses the faker in non-test source, and allows it in a test', async () => {
    const probe =
      "import { scenarios } from '@edigami/x12-834-faker';\n\nexport const s = scenarios;\n";
    const output = await lint({
      'packages/x12-834/src/probe.ts': probe,
      'packages/x12-834/src/probe.test.ts': probe,
    });
    const flagged = [
      ...output.matchAll(
        /(\S+probe\S*\.ts):\d+:\d+ lint\/style\/noRestrictedImports/g,
      ),
    ].map(([, path]) => path?.replaceAll('\\', '/'));
    expect(flagged).toEqual(['packages/x12-834/src/probe.ts']);
  }, 30_000);
});
