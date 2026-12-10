/** A file that `pnpm fixtures` writes. */
export interface Fixture {
  /** Where to write it, relative to the repo root, with `/` separators. */
  readonly path: string;
  /** The exact file content. */
  readonly content: string;
}
