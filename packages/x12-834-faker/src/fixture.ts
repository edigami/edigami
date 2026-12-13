/** The folder for 834 fixtures of guide 005010X220A1. */
export const guideFolder = 'fixtures/x12/834/005010X220A1';

/** A file that `pnpm fixtures` writes: a fixture or a generated doc. */
export interface Fixture {
  /** Where to write it, relative to the repo root, with `/` separators. */
  readonly path: string;
  /** The exact file content. */
  readonly content: string;
}
