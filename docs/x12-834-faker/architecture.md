# Architecture of `@edigami/x12-834-faker`

How the faker is put together, and why. [RFC 00002](../rfc/00002-x12-834-faker.md) has the requirements. The [concepts](concepts/glossary.md) explain the terms used here.

## What it must guarantee

- **Independent.** It imports no other `@edigami` package (a Biome rule and `package.test.ts`), and it never reads pyx12's map. It tests the parsers, so it must not share their code or their source of truth.
- **Deterministic.** The same scenario and seed always give the same bytes ([determinism](concepts/determinism.md)).
- **Synthetic.** Every name has a `TEST` marker, every SSN is from a reserved range and every ID is a placeholder (RFC 00002, decision 14). Tests check all three.
- **Cited.** Every profile value and business rule says where it comes from ([profiles](concepts/profiles.md)).
- **Private.** It runs only on Node.js and is never published.

## The pipeline

A file goes through four steps, each a separate module. Each step's output is plain data that the next step reads:

```text
scenario ──build──▶ Enrollment834 ──render──▶ Segment[] ──mutate──▶ Segment[] ──serialize──▶ text
            │         (model)                              (invalid only)
            │
         profiles, seed, business rules
```

1. **Build** (`builder.ts`). A scenario calls `Transaction834Builder`. The builder stacks the profiles, fills every missing member value from the seed, runs the business rules and returns an `Enrollment834`. The model is JSON-safe and has no X12 text in it, so it doubles as the truth sidecar.
2. **Render** (`render.ts`, `envelope.ts`). It maps model fields to segments and elements. It makes no choices and checks no rules. The envelope renderer writes every count and control number.
3. **Mutate** (`mutate.ts`). For invalid fixtures only: each mutation takes a valid segment list and returns a new one with one thing broken. The builder and renderer never have to make a broken file.
4. **Serialize** (`serialize.ts`). It joins segments with the delimiters and a layout (one line, a line per segment, or CRLF). It drops trailing empty elements, and it refuses a value that contains a delimiter.

Keeping the steps apart means each can be tested alone, a model can be checked before any X12 exists, and an invalid fixture is a valid one plus one recorded change.

## Modules

All in `packages/x12-834-faker/src/`:

| Area             | Files                                                                                  | Role                                                                                                                                                                   |
| ---------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Model            | `model.ts`                                                                             | `Enrollment834` and its parts, each field naming its X12 element                                                                                                       |
| Building         | `builder.ts`, `scenario.ts`                                                            | the fluent builder, and `scenario()` to register a case                                                                                                                |
| Profiles         | `profiles/`                                                                            | `base`, `hcaPebb`, `ump`, `deltaCare`, `eyeMed`, `udp`, `willamette`, `davisVision`, `metLifeVision`, `kpWa`, `kpNw`, `premera`, `uhcMedicare`, and `resolveProfile()` |
| Generated values | `rng.ts`, `identity.ts`, `wa-places.ts`, `dates.ts`                                    | the frozen generator, fake identities, WA places, calendar dates                                                                                                       |
| Rules            | `rules.ts`                                                                             | Level 3 business rules, each with a citation                                                                                                                           |
| Rendering        | `render.ts`, `envelope.ts`, `segment.ts`, `serialize.ts`, `mutate.ts`                  | model to segments to text                                                                                                                                              |
| Cases            | `scenarios/`, `cross-checks/`, `combinations.ts`, `envelope-fixtures.ts`, `invalid.ts` | what gets committed                                                                                                                                                    |
| Output           | `fixtures.ts`, `truth.ts`, `reference.ts`, `primer.ts`, `seeds.ts`, `fixture.ts`       | file paths and contents: fixtures, sidecars, `SOURCES.md`, reference docs, the primer's sample, seeded batches                                                         |
| Commands         | `cli.ts`, `seeds-cli.ts`                                                               | `pnpm fixtures` and `pnpm fixtures:seeds`                                                                                                                              |

Only the two commands write files. Everything else returns paths and contents (`Fixture`), so tests can compare what would be written with what is committed without touching the disk.

## What gets written

`pnpm fixtures` writes:

- `fixtures/x12/834/005010X220A1/valid/`: one `.x12` file and one `.truth.json` per scenario, the truth sidecars of the hand-written cross-checks, and `SOURCES.md` listing every file. It never writes the cross-check `.x12` files.
- `fixtures/x12/envelope/`: the envelope fixtures for `x12-core`, each a real 834 body inside the envelope layout under test. `valid/` files get an envelope truth sidecar, and `invalid/` files get an `.error.json`.
- `docs/x12-834-faker/reference/`: docs generated from the code: the business rules and the profiles.
- the annotated sample in [`docs/x12/834-primer.md`](../x12/834-primer.md): the fixture of one registered scenario, with what each segment means, read from its values. The rest of the primer is written by hand, and `pnpm fixtures` keeps it as is.

`fixtures/README.md` lists the rules every committed fixture follows.

## How it is checked

| Check                           | Where                                               | Catches                                          |
| ------------------------------- | --------------------------------------------------- | ------------------------------------------------ |
| Unit tests per module           | `*.test.ts`                                         | a module that doesn't do what it says            |
| Business rules inside `build()` | `rules.ts`                                          | a model that makes no sense for its sender       |
| Drift check                     | CI: `pnpm fixtures`, then `git diff`                | output changed without being committed           |
| pyx12                           | CI: `pnpm fixtures:check`                           | a file with the wrong structure or codes         |
| Many seeds                      | `seeds.test.ts`; pyx12 per pull request and nightly | a rule that holds only for the committed seed    |
| Cross-checks                    | `cross-checks.test.ts`                              | a faker that is wrong in the same way every time |
| Guards                          | `package.test.ts`, `determinism.test.ts`, Biome     | `@edigami` imports, the clock, `Math.random()`   |

The [correctness levels](concepts/correctness-levels.md) explain which check covers which kind of mistake.

## Decisions

The main decisions, each made in RFC 00002:

| Decision                                                             | Why                                                                                  | RFC 00002               |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------- |
| No `@edigami` dependencies; its own serializer                       | fixtures must not test the parser against itself                                     | decision 2              |
| pyx12 checks structure; the faker never reads its map                | generator and validator must not share a source of truth                             | decisions 3, 4          |
| Scenarios written by hand, not generated from a schema               | each fixture is a case someone chose and can name                                    | decision 4              |
| `build()` returns a model, never X12 text                            | the model is the truth sidecar, and rendering stays a separate, simple step          | decision 5              |
| Frozen PRNG, one stream per field path                               | stable output, and small diffs when a scenario changes                               | decision 5              |
| Layered profiles with citations, no default profile                  | each value is written once, with its source; a scenario names its sender and carrier | decision 6              |
| Commit only combinations that actually differ                        | a fixture per carrier would add bytes but no case                                    | decision 8, plan gap G3 |
| Truth and error sidecars with a schema version                       | parser tests get an independent oracle with a stable shape                           | decision 9              |
| Level 3 in rules, many seeds, cross-checks and review; no X12 reader | a reader of the rendered file would be a second 834 parser                           | decision 10             |
| Test-time generation only for large files and many seeds             | a case that deserves a name deserves a committed, checked fixture                    | decision 11             |
| `asOf` and `PlainDate`; clock and `Math.random()` banned             | output doesn't depend on the day or the time zone                                    | decision 12             |
| Reserved SSN range, `TEST` names, placeholder IDs                    | no fixture can describe a real person or trading partner                             | decision 14             |

The [thin-slice plan](../plans/x12-834-faker-thin-slice.md) records the smaller decisions made while building it, and why.
