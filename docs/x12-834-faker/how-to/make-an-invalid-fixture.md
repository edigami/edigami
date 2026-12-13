# Make an invalid fixture

An invalid fixture is a valid file with one thing broken after rendering, to test that parsers report the error. Instead of a `.truth.json`, it has a `.error.json` [sidecar](../concepts/glossary.md#sidecar): the error a parser should report. This guide adds a CRLF file whose SE01 counts two segments too few.

The builder never makes a broken file. A [mutation](../concepts/glossary.md#mutation) breaks the rendered segments instead, and the serializer still runs after it ([the pipeline](../architecture.md#the-pipeline)).

## 1. Pick the file and what to break

An invalid envelope fixture breaks one of the valid files in [`fixtures/x12/envelope/`](../../../fixtures/x12/envelope/SOURCES.md), named by its case id in `envelope-fixtures.ts`. Break one thing only, so the file fails for one reason.

An error only the 834 guide can tell, such as a segment it doesn't define or a code outside an element's list, goes in [`fixtures/x12/834/005010X220A1/invalid/`](../../../fixtures/x12/834/005010X220A1/SOURCES.md) instead. Add it to `guideInvalidCases` in `invalid-834-fixtures.ts`, with `base` set to a registered scenario's id; the rest of this guide works the same. An inserted segment changes the set's segment count, so bump SE01 too, as `unknownSegment()` there does, or the file fails for two reasons.

The error must be a kind pyx12 can report. The kinds are the `ErrorKind` type in `invalid.ts`: `se-count-mismatch`, `ge-count-mismatch`, `iea-count-mismatch`, `interchange-control-number-mismatch`, `group-control-number-mismatch`, `transaction-control-number-mismatch`, `truncated`, `bom`, `unknown-segment` and `invalid-code`.

## 2. Write the case

Add an object to `envelopeInvalidCases` in `packages/x12-834-faker/src/envelope-fixtures.ts`:

```ts
// An invalid envelope fixture: SE01 of a CRLF file counts two segments fewer
// than the set has. Add the object to `envelopeInvalidCases` in
// envelope-fixtures.ts to register it.
import type { EnvelopeInvalidCase } from '../envelope-fixtures.ts';
import { findSegment, setElement } from '../mutate.ts';

export const seCountTwoTooFew: EnvelopeInvalidCase = {
  id: 'se-count-two-too-few-crlf',
  description:
    'SE01 counts two segments fewer than the set has, in a CRLF file.',
  tags: ['se-count', 'one-set', 'crlf'],
  base: 'one-set-crlf',
  breaks: (segments) => {
    // Read the right count from the valid file, so it can't drift.
    const se = segments[findSegment(segments, { id: 'SE' })];
    const expected = Number(se?.elements[0]);
    const actual = expected - 2;
    return {
      mutations: [setElement({ id: 'SE' }, 1, String(actual))],
      error: {
        kind: 'se-count-mismatch',
        segment: 'SE',
        element: 'SE01',
        expected,
        actual,
      },
    };
  },
};
```

- `base` is the valid case it breaks.
- `breaks` gets the valid segments and returns the mutations and the error. Read the expected value from the segments, so the error can't drift from the file.
- `setElement`, `removeSegment` and `insertAfter` in `mutate.ts` make the mutations. Each picks a segment by its ID and, with `nth`, which one: `-1` is the last.
- To cut off the end of the file instead, return `mutations: []` and `cut`, the number of bytes to cut. `breaks` also gets the valid file's text as its second argument, to work the cut out from. `truncate()` in `envelope-fixtures.ts` does this, and keeps the cut inside the IEA: a deeper cut also loses the GE or SE, and pyx12 reports each missing trailer as another error.
- To put a UTF-8 BOM in front of the file, return `mutations: []` and `bom: true`. `withBom()` in `envelope-fixtures.ts` does this. The BOM goes on after the mutations and the cut.
- `invalidFixtures()` throws if the mutations, the cut and the BOM leave the file as it was.

## 3. Write the fixture and check it

```sh
pnpm fixtures
pnpm fixtures:check fixtures/x12/envelope/invalid/se-count-two-too-few-crlf.x12
```

`pnpm fixtures` writes the `.x12` file, its `.error.json` and a row in `SOURCES.md`. `pnpm fixtures:check` passes only if pyx12 rejects the file with the error the `.error.json` records.

## A new kind of error

To add a kind, add it to `ErrorKind` in `invalid.ts`, then map it to what pyx12 reports in `REASONS` in `scripts/fixtures-check/check.py`, and add it to the table in [scripts/fixtures-check](../../../scripts/fixtures-check/README.md). A kind that isn't in `REASONS` can't be checked, so its files fail.

The example above is `packages/x12-834-faker/src/examples/se-count-two-too-few.ts`. A test builds its two files and checks the recorded error.
