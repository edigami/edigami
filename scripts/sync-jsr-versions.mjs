// Changesets only bumps package.json. Copy each package's version into its
// jsr.json so npm and JSR publish the same version.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const packagesDir = new URL('../packages/', import.meta.url);

/** The file's text, or undefined if it doesn't exist. */
async function readIfExists(url) {
  try {
    return await readFile(url, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  }
}

for (const name of await readdir(packagesDir)) {
  const dir = new URL(`${name}/`, packagesDir);
  const jsrPath = new URL('jsr.json', dir);
  const jsrText = await readIfExists(jsrPath);
  if (jsrText === undefined) continue;

  const { version } = JSON.parse(
    await readFile(new URL('package.json', dir), 'utf8'),
  );
  const jsr = JSON.parse(jsrText);
  if (jsr.version === version) continue;

  jsr.version = version;
  await writeFile(jsrPath, `${JSON.stringify(jsr, null, 2)}\n`);
  console.log(`${join('packages', name, 'jsr.json')}: ${version}`);
}
