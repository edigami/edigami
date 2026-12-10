# Determinism

The same scenario and seed always give the same bytes, on any machine, in any time zone, on any day ([RFC 00002](../../rfc/00002-x12-834-faker.md), decisions 5 and 12). That is what makes the [drift check](glossary.md#drift-check) work: CI runs `pnpm fixtures` and fails if a committed fixture would change.

## Seeds

A scenario gives what matters to its case and leaves the rest out. The builder fills in each missing value from a seed: a name with a `TEST` marker, an SSN from the 900–999 area, a Washington address, a birth date that fits the coverage.

```ts
new Transaction834Builder({ sender: hcaPebb, receiver: ump }, { seed: 7 });
```

- A scenario's own seed is `seed` in its metadata, default `0`. Its committed fixture is built with that seed.
- Seeds are integers from 0 to 2^32 − 1.
- Another seed gives another, equally valid file. The many-seed tests build every scenario with seeds 1 to 500 to find rules that hold for the committed fixture by luck.
- A value the scenario gives is used as given, whatever the seed. A scenario that gives every value builds the same file for every seed. The [cross-checks](glossary.md#cross-check) do, so they can be compared byte for byte with hand-written files.

## One random stream per field

The faker has one source of randomness, `rng.ts`: the mulberry32 generator, seeded through an FNV-1a hash of the seed and a [field path](glossary.md#field-path):

```ts
rng(seed, 'member[0].dmg.birthDate');
```

Each field path has its own stream. Adding a field, giving one value in a scenario, or adding a member after the others leaves every other generated value as it was. Only the values whose path changed come out different, so a fixture diff stays small and shows what the change did.

`rng.ts` is frozen. Changing any line changes every generated fixture, and its golden-value tests fail on purpose. The word lists in `identity.ts` and the places in `wa-places.ts` are picked by index, so they are append-only for the same reason.

`@faker-js/faker` isn't used: its seeded output changes between versions, and its values have no `TEST` marker.

## Dates

Every scenario has an `asOf` date. The file's dates (ISA09, GS04, BGN03) come from it, and its times from the scenario's `time`. Coverage dates are written relative to it with helpers such as `firstOfNextMonth(asOf)` and `endOfMonth(...)`. An absolute date is fine where the case needs one, such as a leap day.

Dates are `PlainDate` values (`{ year, month, day }`) with their own helpers in `dates.ts`. JavaScript's `Date` is never used for calendar math: it carries a time and a time zone, so the same code can land on a different day on another machine.

## What is banned

A test (`determinism.test.ts`) fails if any file in the faker calls:

- `Date.now()` or `new Date()` without arguments: they read the clock, so the output would change every day.
- `Math.random()`: it can't be seeded.

## When a fixture changes

A fixture changes only when its scenario, a profile, the renderer, a word list or the generator changes. The drift check then fails until the new output is committed, so every change to a fixture shows up in a pull request next to the code that caused it.

To change a fixture, change its scenario or the code, run `pnpm fixtures`, and read the diff before committing it. A diff much larger than expected usually means a frozen file changed.
