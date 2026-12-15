// The package README (the parser plan, step 21): it names every export, so
// a new one can't ship undocumented, and every link to this repo leads to a
// file and heading that exist.
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const packageDir = fileURLToPath(new URL('../', import.meta.url));
const repoRoot = join(packageDir, '../..');
/** Links to this repo are absolute, so they work on npm and JSR too. */
const repoUrl = 'https://github.com/edigami/edigami/blob/main/';

const read = (path: string) => readFile(path, 'utf8');
const readme = await read(join(packageDir, 'README.md'));
const index = await read(join(packageDir, 'src/index.ts'));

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

/** Every name `index.ts` exports, types included. */
function exportedNames(source: string): string[] {
  return [...source.matchAll(/export (?:type )?\{([^}]*)\}/g)].flatMap(
    ([, list]) =>
      (list as string)
        .split(',')
        .map((name) => name.replace(/^\s*type\s+/, '').trim())
        .filter((name) => name !== ''),
  );
}

describe('package README', () => {
  it('names every export', () => {
    const names = exportedNames(index);
    expect(names).toContain('readSegments');
    expect(names).toContain('TransactionSetSpec');
    const named = new Set(
      [...readme.matchAll(/`([A-Za-z][A-Za-z0-9]*)(?:\([^`]*\))?`/g)].map(
        (m) => m[1],
      ),
    );
    expect(names.filter((name) => !named.has(name))).toEqual([]);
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
