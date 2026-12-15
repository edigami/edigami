// The package README (plan step 21). Its code is the code in examples/,
// byte for byte, and shows what that code gives for two fixtures; it names
// every issue kind; and every link to this repo leads to a file and heading
// that exist.
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as core from '@edigami/x12-core';
import { describe, expect, it } from 'vitest';
import { describe834 } from './examples/quick-start.ts';
import { readStrictly } from './examples/read-strictly.ts';
import { issueKinds, X12Error } from './index.ts';

const packageDir = fileURLToPath(new URL('../', import.meta.url));
const repoRoot = join(packageDir, '../..');
const examplesDir = join(packageDir, 'src/examples');
const fixturesDir = join(repoRoot, 'fixtures/x12/834/005010X220A1');
/** Links to this repo are absolute, so they work on npm and JSR too. */
const repoUrl = 'https://github.com/edigami/edigami/blob/main/';

const read = (path: string) => readFile(path, 'utf8');
const readme = await read(join(packageDir, 'README.md'));
const examples = (await readdir(examplesDir)).sort();

/** The contents of each fenced block with this info string, in order. */
function fencedBlocks(markdown: string, info: string): string[] {
  const fence = new RegExp(`^\`\`\`${info}\\n([\\s\\S]*?)^\`\`\`$`, 'gm');
  return [...markdown.matchAll(fence)].map((m) => m[1] as string);
}

/** Markdown with its fenced code blocks removed. */
const withoutFences = (markdown: string) =>
  markdown.replace(/^```[\s\S]*?^```$/gm, '');

/** GitHub's anchor for a heading: lower case, punctuation dropped, spaces to hyphens. */
const anchor = (heading: string) =>
  heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N} _-]/gu, '')
    .replace(/ /g, '-');

describe('package README', () => {
  it('shows each example in examples/, byte for byte, in order', async () => {
    const sources = await Promise.all(
      ['quick-start.ts', 'read-strictly.ts'].map((name) =>
        read(join(examplesDir, name)),
      ),
    );
    expect(examples).toEqual(['quick-start.ts', 'read-strictly.ts']);
    expect(fencedBlocks(readme, 'ts')).toEqual(sources);
  });

  it('shows what the quick start gives for a valid and an invalid file', async () => {
    const shown = await Promise.all(
      [
        'valid/add-subscriber-with-dependents.x12',
        'invalid/invalid-code-hd03-second-coverage.x12',
      ].map(
        async (name) =>
          `${describe834(await read(join(fixturesDir, name))).join('\n')}\n`,
      ),
    );
    expect(fencedBlocks(readme, 'text')).toEqual(shown);
  });

  it('reads a valid file strictly, and reports each issue of an invalid one', async () => {
    const reported: string[] = [];
    const report = (message: string) => reported.push(message);
    const valid = readStrictly(
      await read(join(fixturesDir, 'valid/add-subscriber-with-dependents.x12')),
      report,
    );
    expect(valid?.transactionSets[0]?.members).toHaveLength(4);
    expect(reported).toEqual([]);

    const invalid = readStrictly(
      await read(
        join(fixturesDir, 'invalid/invalid-code-hd03-second-coverage.x12'),
      ),
      report,
    );
    expect(invalid).toBeUndefined();
    expect(reported).toHaveLength(1);
    expect(reported[0]).toContain('XYZ');
  });

  it('lets the strict reader rethrow what isn’t an X12Error', () => {
    expect(() => readStrictly(42 as unknown as string, () => {})).toThrow(
      TypeError,
    );
  });

  it('names every issue kind in its table', () => {
    const named = new Set(
      [...readme.matchAll(/^\| (.+?) \|/gm)].flatMap(([, cell]) =>
        [...(cell as string).matchAll(/`([a-z-]+)`/g)].map((m) => m[1]),
      ),
    );
    expect(issueKinds.filter((kind) => !named.has(kind))).toEqual([]);
  });

  it('links only to files and headings in this repo that exist', async () => {
    const links = [...withoutFences(readme).matchAll(/\]\(([^)\s]+)\)/g)].map(
      (m) => m[1] as string,
    );
    expect(links.length).toBeGreaterThan(0);
    const broken: string[] = [];
    for (const link of links) {
      if (!link.startsWith(repoUrl)) {
        broken.push(`${link}: not a link to ${repoUrl}`);
        continue;
      }
      const [path = '', fragment] = link.slice(repoUrl.length).split('#', 2);
      const target = join(repoRoot, path);
      const found = await stat(target).then(
        () => true,
        () => false,
      );
      if (!found) broken.push(`${link}: no such file`);
      else if (fragment !== undefined) {
        const headings = [
          ...withoutFences(await read(target)).matchAll(/^#{1,6} (.+)$/gm),
        ].map((m) => anchor((m[1] as string).replace(/`/g, '')));
        if (!headings.includes(fragment)) broken.push(`${link}: no heading`);
      }
    }
    expect(broken).toEqual([]);
  });
});

// A caller's package manager may not let it import x12-core, so this
// package passes on what a caller of parse and tryParse needs from it.
describe('exports for a caller of parse', () => {
  it('are x12-core’s own, not copies', () => {
    expect(X12Error).toBe(core.X12Error);
    expect(issueKinds).toBe(core.issueKinds);
  });
});
