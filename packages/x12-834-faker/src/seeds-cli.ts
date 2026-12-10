// `pnpm fixtures:seeds <folder> [--from N] [--count N]`: writes every
// scenario built with `count` seeds from `from` (default 1 and
// `propertySeedCount`) to `<folder>/valid/`, for one pyx12 batch
// (`pnpm fixtures:check <folder>`). The folder is for a test run, never
// fixtures/: these files aren't committed. Refuses a `valid/` folder that
// already holds files, so a batch never mixes in an older run.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { propertySeedCount, seededFixtures } from './seeds.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    from: { type: 'string', default: '1' },
    count: { type: 'string', default: String(propertySeedCount) },
  },
});

if (positionals.length !== 1) {
  console.error('usage: pnpm fixtures:seeds <folder> [--from N] [--count N]');
  process.exit(2);
}

const valid = join(resolve(positionals[0] as string), 'valid');
if (existsSync(valid) && readdirSync(valid).length > 0) {
  console.error(`${valid} isn't empty; give a new folder`);
  process.exit(2);
}

const range = { from: Number(values.from), count: Number(values.count) };
const files = seededFixtures(range);
mkdirSync(valid, { recursive: true });
for (const file of files) {
  // No newline translation: the bytes on disk are the bytes in `content`.
  writeFileSync(
    join(valid, file.path.slice('valid/'.length)),
    file.content,
    'utf8',
  );
}
const last = range.from + range.count - 1;
console.log(
  `wrote ${files.length} file(s) to ${valid}: seeds ${range.from} to ${last}`,
);
