// The faker's hand-written docs (RFC 00002, decision 13): the package README,
// docs/x12-834-faker/ and the 834 primer. The README's quick start must be
// the code in examples/quick-start.ts and show what it prints; each how-to
// guide's code must be a file in examples/, which how-to.test.ts runs; and
// every relative link, anchors included, must lead somewhere.
import { readdir, readFile, stat } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { x12 } from './examples/quick-start.ts';

const packageDir = fileURLToPath(new URL('../', import.meta.url));
const repoRoot = join(packageDir, '../..');
const readmePath = join(packageDir, 'README.md');
const primerPath = join(repoRoot, 'docs/x12/834-primer.md');
const docsDir = join(repoRoot, 'docs/x12-834-faker');
const howToDir = join(docsDir, 'how-to');
const examplesDir = join(packageDir, 'src/examples');

/** A path relative to the repo root, with forward slashes. */
function repoPath(path: string): string {
  return relative(repoRoot, path).replace(/\\/g, '/');
}

function read(path: string): Promise<string> {
  return readFile(path, 'utf8');
}

async function exists(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
    throw error;
  }
}

/** Every Markdown file under `dir`, recursively. */
async function markdownFiles(dir: string): Promise<string[]> {
  const found = await Promise.all(
    (await readdir(dir)).map(async (name) => {
      const path = join(dir, name);
      if ((await stat(path)).isDirectory()) {
        return markdownFiles(path);
      }
      return name.endsWith('.md') ? [path] : [];
    }),
  );
  return found.flat();
}

/** The contents of each fenced block with this info string, in order. */
function fencedBlocks(markdown: string, info: string): string[] {
  const fence = new RegExp(`^\`\`\`${info}\\n([\\s\\S]*?)^\`\`\`$`, 'gm');
  return [...markdown.matchAll(fence)].map((m) => m[1] as string);
}

/** Markdown with its fenced code blocks removed. */
function withoutFences(markdown: string): string {
  return markdown.replace(/^```[\s\S]*?^```$/gm, '');
}

/** Markdown with its fenced code blocks and inline code removed. */
function prose(markdown: string): string {
  return withoutFences(markdown).replace(/`[^`\n]*`/g, '');
}

/** GitHub's anchor for a heading: lower case, punctuation dropped, spaces to hyphens. */
function anchor(heading: string): string {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N} _-]/gu, '')
    .replace(/ /g, '-');
}

function anchorsOf(markdown: string): Set<string> {
  return new Set(
    [...withoutFences(markdown).matchAll(/^#{1,6} (.+)$/gm)].map((m) =>
      anchor((m[1] as string).replace(/`/g, '')),
    ),
  );
}

/** Each relative link target in a file, as `[path, fragment]`. */
function relativeLinks(markdown: string): [string, string | undefined][] {
  return [...prose(markdown).matchAll(/\]\(([^)\s]+)\)/g)]
    .map((m) => m[1] as string)
    .filter((target) => !/^[a-z]+:/i.test(target))
    .map((target) => {
      const [path, fragment] = target.split('#', 2);
      return [path ?? '', fragment];
    });
}

// it.each needs its cases while the tests are collected, so these are read
// up front.
const readme = await read(readmePath);
const guides = (await readdir(howToDir)).sort();
const examples = (await readdir(examplesDir))
  .filter((name) => name.endsWith('.ts'))
  .sort();
const docFiles = [readmePath, primerPath, ...(await markdownFiles(docsDir))];

describe('package README quick start', () => {
  it('is the code in examples/quick-start.ts, byte for byte', async () => {
    const example = await read(join(packageDir, 'src/examples/quick-start.ts'));
    expect(fencedBlocks(readme, 'ts')).toEqual([example]);
  });

  it('shows what the example builds', () => {
    expect(fencedBlocks(readme, 'text')).toEqual([x12]);
  });

  it('builds a dental file for the receiver it names', () => {
    expect(x12).toContain('HD*021**DEN*EDIGAMI-DELTACARE*EMP~');
  });
});

describe('how-to guides', () => {
  const shown = async (name: string) =>
    fencedBlocks(await read(join(howToDir, name)), 'ts');
  const exampleSources = () =>
    Promise.all(examples.map((e) => read(join(examplesDir, e))));

  it('covers each task RFC 00002 names', () => {
    expect(guides).toEqual([
      'add-a-business-rule.md',
      'add-a-receiver-profile.md',
      'add-a-scenario.md',
      'make-an-invalid-fixture.md',
      'support-a-newer-guide.md',
    ]);
  });

  it.each(guides)(
    '%s shows only code from examples/, byte for byte',
    async (name) => {
      const files = new Set(await exampleSources());
      const blocks = await shown(name);
      expect(blocks.length).toBeGreaterThan(0);
      for (const block of blocks) {
        expect(files.has(block), block.split('\n', 1)[0]).toBe(true);
      }
    },
  );

  it('shows every example in examples/ in a guide or the README', async () => {
    const blocks = new Set([
      ...(await Promise.all(guides.map(shown))).flat(),
      ...fencedBlocks(readme, 'ts'),
    ]);
    const sources = await exampleSources();
    const unshown = examples.filter(
      (_, i) => !blocks.has(sources[i] as string),
    );
    expect(unshown).toEqual([]);
  });
});

describe('faker docs links', () => {
  it('finds the primer, the concept docs, the how-to guides and the architecture doc', () => {
    const names = docFiles.map(repoPath);
    expect(names).toEqual(
      expect.arrayContaining([
        'packages/x12-834-faker/README.md',
        'docs/x12/834-primer.md',
        'docs/x12-834-faker/architecture.md',
        'docs/x12-834-faker/concepts/glossary.md',
        'docs/x12-834-faker/concepts/correctness-levels.md',
        'docs/x12-834-faker/concepts/profiles.md',
        'docs/x12-834-faker/concepts/determinism.md',
        'docs/x12-834-faker/how-to/add-a-scenario.md',
      ]),
    );
  });

  it.each(docFiles.map((f) => [repoPath(f), f]))(
    '%s links only to files and headings that exist',
    async (_name, file) => {
      const links = relativeLinks(await read(file));
      const broken = await Promise.all(
        links.map(async ([path, fragment]) => {
          const target = path === '' ? file : join(dirname(file), path);
          if (!(await exists(target))) {
            return [`${path}: no such file`];
          }
          if (fragment === undefined || !target.endsWith('.md')) {
            return [];
          }
          return anchorsOf(await read(target)).has(fragment)
            ? []
            : [`${path}#${fragment}: no such heading`];
        }),
      );
      expect(broken.flat()).toEqual([]);
    },
  );

  it('catches a broken link and a missing heading', () => {
    const markdown = '# Top\n\n[a](missing.md) [b](#nowhere) [c](#top)';
    expect(relativeLinks(markdown)).toEqual([
      ['missing.md', undefined],
      ['', 'nowhere'],
      ['', 'top'],
    ]);
    expect([...anchorsOf(markdown)]).toEqual(['top']);
    expect(anchor('Level 1: syntax')).toBe('level-1-syntax');
    expect([...anchorsOf('## `audit-uses-030-xn`')]).toEqual([
      'audit-uses-030-xn',
    ]);
  });
});
