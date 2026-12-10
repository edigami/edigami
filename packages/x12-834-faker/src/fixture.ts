/** A file that `pnpm fixtures` writes: a fixture or a generated doc. */
export interface Fixture {
  /** Where to write it, relative to the repo root, with `/` separators. */
  readonly path: string;
  /** The exact file content. */
  readonly content: string;
}
