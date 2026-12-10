// `pnpm fixtures`: writes every fixture and every generated reference doc
// under the repo root, then rewrites the generated block of the 834 primer. Run directly by Node.js, which strips the types
// (Node 22.18 or later).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fixtures } from './fixtures.ts';
import { primerFixture, primerPath } from './primer.ts';
import { referenceDocs } from './reference.ts';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));

for (const fixture of [...fixtures(), ...referenceDocs()]) {
  const target = join(repoRoot, fixture.path);
  mkdirSync(dirname(target), { recursive: true });
  // No newline translation: the bytes on disk are the bytes in `content`.
  writeFileSync(target, fixture.content, 'utf8');
  console.log(`wrote ${fixture.path}`);
}

// The primer is written by hand around its generated block, so its current
// text is the input.
const primer = join(repoRoot, primerPath);
writeFileSync(
  primer,
  primerFixture(readFileSync(primer, 'utf8')).content,
  'utf8',
);
console.log(`wrote ${primerPath}`);
