import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// RFC 00002 decision 12: the same scenario and seed must always produce the
// same bytes. The system clock and Math.random() break that, and Math.random()
// cannot be seeded, so the faker uses asOf and its own frozen PRNG instead.

const srcDir = fileURLToPath(new URL('./', import.meta.url));
const thisFile = 'determinism.test.ts';

const banned = [
  { name: 'Date.now()', pattern: /\bDate\.now\s*\(/ },
  { name: 'argument-less new Date()', pattern: /\bnew\s+Date\s*\(\s*\)/ },
  { name: 'Math.random()', pattern: /\bMath\.random\s*\(/ },
];

function findBanned(source: string): string[] {
  return source
    .split('\n')
    .flatMap((line, index) =>
      banned
        .filter(({ pattern }) => pattern.test(line))
        .map(({ name }) => `line ${index + 1}: ${name}`),
    );
}

describe('determinism guard', () => {
  it('flags each banned call and allows dated or seeded alternatives', () => {
    const now = ['Date', 'now()'].join('.');
    const random = ['Math', 'random()'].join('.');
    expect(findBanned(`const t = ${now};`)).toEqual(['line 1: Date.now()']);
    expect(findBanned('const d = new Date();')).toEqual([
      'line 1: argument-less new Date()',
    ]);
    expect(findBanned('const d = new Date ( );')).toHaveLength(1);
    expect(findBanned(`const r = ${random};`)).toEqual([
      'line 1: Math.random()',
    ]);
    expect(findBanned("const d = new Date('2026-01-01');")).toEqual([]);
    expect(findBanned('const r = rng(seed, path).next();')).toEqual([]);
  });

  it('finds no clock or Math.random() call in src', async () => {
    const files = (await readdir(srcDir, { recursive: true, encoding: 'utf8' }))
      .map((file) => file.replaceAll('\\', '/'))
      .filter((file) => file.endsWith('.ts') && file !== thisFile);

    const sources = await Promise.all(
      files.map((file) => readFile(`${srcDir}/${file}`, 'utf8')),
    );
    const hits = files.flatMap((file, i) =>
      findBanned(sources[i] as string).map((hit) => `${file} ${hit}`),
    );

    expect(files.length).toBeGreaterThan(0);
    expect(hits).toEqual([]);
  });
});
