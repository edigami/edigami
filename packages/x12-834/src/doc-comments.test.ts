// Doc comments: every name `index.ts` exports from this package's own
// modules, and every public member of an exported interface, type or class,
// carries one, so an editor's hover and the JSR docs never come up blank.
// x12-core and x12-834 hold the same copy of this file.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const srcDir = fileURLToPath(new URL('./', import.meta.url));
const read = (module: string) => readFile(`${srcDir}${module}.ts`, 'utf8');
const index = await read('index');

/** The names `index.ts` exports from each of this package's modules. */
function exportsByModule(source: string): Map<string, string[]> {
  const byModule = new Map<string, string[]>();
  for (const [, list, module] of source.matchAll(
    /export (?:type )?\{([^}]*)\} from '\.\/([\w-]+)\.ts'/g,
  )) {
    const names = (list as string)
      .split(',')
      .map((name) => name.replace(/^\s*type\s+/, '').trim())
      .filter((name) => name !== '');
    byModule.set(module as string, [
      ...(byModule.get(module as string) ?? []),
      ...names,
    ]);
  }
  return byModule;
}

const declaration =
  /^export (?:declare )?(?:abstract )?(?:const|function\*?|class|type|interface|enum) (\w+)/;
/** A member at the top level of a body; `#private` ones don't match. */
const member =
  /^ {2}(?:(?:override|readonly|static|get|set) )*(\w+)\??\s*[(:<=]/;

/** Each of `names` in `source`, or a public member of one, that has no doc comment. */
function undocumented(source: string, names: readonly string[]): string[] {
  const lines = source.split('\n');
  const found = new Set<string>();
  const missing: string[] = [];
  const hasDoc = (line: number) => lines[line - 1]?.trimEnd().endsWith('*/');
  let body: string | undefined;
  lines.forEach((line, i) => {
    if (body !== undefined) {
      if (line.startsWith('}')) body = undefined;
      else {
        const name = line.match(member)?.[1];
        if (name !== undefined && !hasDoc(i)) missing.push(`${body}.${name}`);
      }
      return;
    }
    const name = line.match(declaration)?.[1];
    if (name === undefined || !names.includes(name)) return;
    found.add(name);
    if (!hasDoc(i)) missing.push(name);
    if (
      /^export (?:\w+ )*(?:class|interface|type) /.test(line) &&
      line.endsWith('{')
    )
      body = name;
  });
  const notFound = names.filter((name) => !found.has(name));
  return [...missing, ...notFound.map((name) => `${name}: no declaration`)];
}

describe('doc comments', () => {
  it('find the exports of index.ts', () => {
    expect(exportsByModule(index).size).toBeGreaterThan(0);
  });

  it('cover every export and public member', async () => {
    const missing: string[] = [];
    for (const [module, names] of exportsByModule(index))
      for (const name of undocumented(await read(module), names))
        missing.push(`${module}.ts: ${name}`);
    expect(missing).toEqual([]);
  });

  it('are required of a member, but not of a private one', () => {
    const source = [
      '/** A. */',
      'export interface A {',
      '  /** Documented. */',
      '  readonly b: string;',
      '  c?: number;',
      '}',
      'export class D {',
      '  readonly #e = 1;',
      '  get f(): number {',
      '    return 1;',
      '  }',
      '}',
    ].join('\n');
    expect(undocumented(source, ['A', 'D'])).toEqual(['A.c', 'D', 'D.f']);
  });
});
