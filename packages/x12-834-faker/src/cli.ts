// `pnpm fixtures`: writes every fixture and every generated reference doc
// under the repo root. Run directly by Node.js, which strips the types
// (Node 22.18 or later).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fixtures } from './fixtures.ts';
import { referenceDocs } from './reference.ts';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));

for (const fixture of [...fixtures(), ...referenceDocs()]) {
  const target = join(repoRoot, fixture.path);
  mkdirSync(dirname(target), { recursive: true });
  // No newline translation: the bytes on disk are the bytes in `content`.
  writeFileSync(target, fixture.content, 'utf8');
  console.log(`wrote ${fixture.path}`);
}
