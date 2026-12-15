# 00001 — Fixtures as the test data source

> **Status: ACCEPTED** (2026-12-14). The design is settled; the work still ahead is in [Follow-ups](#follow-ups) ([RFC statuses](README.md#status)).

Proposes where X12 test data comes from, how it's laid out in the repo and how tests use it. The goal is a corpus of 834 files that is varied enough for regression testing, in a layout that also works for other X12 transaction sets (835, 837 and so on) later.

## Problem

There is no large public corpus of real 834 files. Real 834s contain protected health information (PHI): member names, SSNs, dates of birth. HIPAA rules mean nobody publishes them. A regression corpus has to be put together from a few small public sources plus synthetic files we write ourselves.

## Sources

| Source                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | What it gives                                                                                              | Committable?                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| **pyx12 test files** ([gist](https://gist.github.com/azoner/5286718), and the pyx12 repo's own tests)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Real-format 005010X220A1 interchanges, including one with several ST/SE transaction sets                   | pyx12 is BSD-licensed, which is compatible with MIT if we keep attribution. Check each file. |
| **CMS FFE 834 Companion Guide** ([v1.5 on cms.gov](https://cms.gov/cciio/resources/regulations-and-guidance/downloads/companion-guide-for-ffe-enrollment-transaction-v15.pdf), [v7.2 mirror](https://ichraconnect.hioscar.com/CMS_X12_834_Companion_Guide_v7.2.pdf))                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Example enrollment transactions, heavy use of loop 2700 (reporting categories)                             | US federal works are generally public domain. Get v7.2 from cms.gov, not the mirror.         |
| **State exchange companion guides** ([DC](https://hbx.dc.gov/sites/default/files/dc/sites/Health%20Benefit%20Exchange%20Authority/publication/attachments/DCExchangeBenefitEnrollmentCompanionGuide_v101_0.pdf), [Covered California](https://www.hbex.ca.gov/stakeholders/plan-management/PDFs/March-1-2018_2019-Qualified-Health-Plan-Application-Covered-California-for-Small-Business/Appendix%20M%20834%20Companion%20Guide%20Design%20v2.2.pdf), [Washington](https://wahealthplanfinder.org/content/dam/wahbe-assets/plan-certification-workgroup/834%20Companion%20Guide%202023.pdf), [New Mexico / GetInsured](https://carriers.bewellnm.com/wp-content/uploads/2024/11/GetInsured-834-Companion-Guide-v24.03.00.pdf)) | Real-world variations, such as custom REF qualifiers and 2700 usage                                        | Mixed. Use as a reference and write our own files.                                           |
| **Insurer companion guides** ([Florida Blue](https://files.guidewell.com/m/23b6b1dccda24f07/original/Florida-Blue-834-Companion-Guide.pdf), [Geisinger](https://www.geisinger.org/-/media/OneGeisinger/Files/PDFs/Provider/Companion-Docs/ghp834.pdf?la=en))                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Same as above                                                                                              | Copyrighted. Reference only.                                                                 |
| **Healthcare-Data-Insight api-examples** ([edi_files/834](https://github.com/Healthcare-Data-Insight/api-examples/tree/main/edi_files/834))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 12 files, mostly TR3 examples (`X220-…`) plus one file using every optional 2100 loop, 2310, 2320 and 2700 | **No. Reference only.** No license, and most files are the X12 TR3 examples.                 |
| **EdiFabric edifabric-examples-x12** ([Files](https://github.com/EdiFabric/edifabric-examples-x12/tree/master/Files))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | One 834 (`HIPAA/BenefitEnrollment.txt`): a TR3 example with a UTF-8 BOM and `ISA11=U`                      | **No. Reference only.** No license; commercial vendor.                                       |
| **Databricks x12-edi-parser** ([sampledata/834](https://github.com/databricks-industry-solutions/x12-edi-parser/tree/main/sampledata))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Two 834s, one a New York Medicaid-style file with a long 2700 loop and repeated composites                 | **No. Reference only.** The Databricks License allows use only with Databricks services.     |
| **X12 TR3 005010X220A1** (the official implementation guide from X12.org)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | The authoritative examples                                                                                 | Licensed by X12. Don't commit them verbatim; write our own based on them.                    |
| **Synthetic files we write**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Most of the corpus                                                                                         | Yes. This is how we get real diversity.                                                      |

The public files are seeds. Most of the corpus is synthetic.

**Never commit a file from a source marked "Reference only"**, in whole or in part, verbatim or lightly edited. Read it to learn real-world layouts and quirks, then write our own file from scratch.

## Coverage

The 834 corpus should cover these areas:

- **Maintenance types (INS03):** 021 add, 001 change, 024 cancel/term, 025 reinstate, 030 audit (full file).
- **BGN08 action codes:** 2 (changes only), 4 (verify), RX (replace).
- **Who's covered:** a subscriber alone, a subscriber with dependents, and a dependent-only change.
- **Coverage (loop 2300):** several HD loops per member, and DTP date ranges.
- **Optional loops:** 2100A–H (mailing address, employer, school, custodial parent, responsible person), 2310 provider, 2320 coordination of benefits, 2700 reporting categories.
- **Envelope:** several GS groups or ST transaction sets per ISA, different delimiters, segments with and without newlines, CRLF line endings, the ISA11 repetition separator.
- **Invalid files:** wrong SE, GE and IEA counts, mismatched control numbers (ST02/SE02, ISA13/IEA02, a repeated GE02), truncated files and a UTF-8 BOM, all in `x12/envelope/invalid/`; an unknown segment and an invalid code, in the 834's `invalid/`. A BOM is invalid: pyx12 rejects it, unlike CRLF.

No current profile produces INS03 `025`, BGN08 `RX`, BGN01 `15`, RD8 dates, or loops 2100D–H, 2310 and 2320. [Follow-ups](#follow-ups) names the profile expected to bring each, or marks it as deferred. The rest is produced today: BGN08 `2` and `4`, loops 2100B (incorrect member name), 2100C (mailing address) and 2700 (reporting categories).

CRLF line endings are valid, not invalid: X12 ends a segment with its terminator, so a line break after it is only layout, and pyx12 accepts it. A parser must read CRLF, LF and no line breaks alike (decided 2026-12-10).

## Layout

A repo-root `fixtures/` folder, not one inside each package:

```
fixtures/
  README.md                    # provenance and licensing rules for everything below
  x12/
    envelope/                  # transaction-set-agnostic: ISA/GS/delimiters/control numbers, used by x12-core tests
      valid/
      invalid/
    834/                       # transaction set, matching the package name x12-834
      005010X220A1/            # implementation guide / version
        SOURCES.md             # where each file came from, and its license
        valid/
          add-subscriber-with-dependents.x12
          add-subscriber-with-dependents.truth.json     # what the faker built (the independent oracle)
          add-subscriber-with-dependents.expected.json  # parser snapshot, once the parser exists
          audit-full-file.x12
          ...
        invalid/
          se-count-mismatch.x12
          se-count-mismatch.error.json                  # the error the parser should report
          ...
    835/005010X221A1/          # future
    837/005010X222A1/          # future (837P)
  edifact/                     # if the project ever goes there
```

Why this layout:

- **Repo root:** x12-core needs envelope and delimiter fixtures for every transaction set, and tests across packages may need them too. It also keeps fixtures out of the published packages: npm ships only `dist/` and JSR ships only `src/`.
- **`x12/<transaction-set>/<guide-version>/`:** the transaction set comes first so it lines up with the package names. The guide ID goes under it because the same transaction set exists in other versions (for example 834 in 004010X095A1, or later non-HIPAA versions). The `x12/` level leaves room for EDIFACT.
- **`valid/` and `invalid/`:** each folder maps to a simple test loop.
- **Sidecars next to each input:** the faker's ground truth for correctness, the parser snapshot for regression, and the expected error for invalid files. See [Expected outputs](#expected-outputs).
- **`.x12` extension:** clearer than `.edi` once EDIFACT is in the picture.

## Writing synthetic fixtures

Most fixtures are generated by `@edigami/x12-834-faker`, an internal builder whose requirements are in [RFC 00002](00002-x12-834-faker.md). A few are written fully by hand, and an outside validator checks all of them.

### Ground rules

- **Start from a scenario, not a file.** Each fixture begins as a one-line description, such as "subscriber plus two dependents, add, BGN08=4". Never start from a copy of a reference file, even an edited one.
- **Fake values in realistic shapes** (details in RFC 00002, decision 14):
  - Every name contains a `TEST` marker, for example `TESTALPHA O'TESTNAME-BRAVO JR`, while still covering apostrophes, hyphens, suffixes, maximum lengths and two-line addresses.
  - SSNs only from area `900`–`999` with group `01`–`49`, in generated and hand-written fixtures alike. The SSA advertising range 987-65-4320 to 987-65-4329 is not allowed: its group 65 is an ITIN group.
  - Phone numbers 555-0100 to 555-0199; emails at `example.com`; sender, receiver, carrier and group IDs with an `EDIGAMI` or `TEST` prefix, never real trading-partner IDs.
  - Real public reference data (WA cities, ZIP and county codes) is fine; street addresses stay fake.
  - Fixed dates from each scenario's `asOf`, never today's date.
- **Provenance for every file.** `SOURCES.md`, generated by the faker, lists each fixture with its scenario description and "synthetic, written for edigami". Hand-written fixtures are listed too. A file that isn't listed there doesn't belong in `fixtures/`.

### Scenario catalog

`SOURCES.md` doubles as the catalog: one row per fixture, grouped by the areas in [Coverage](#coverage). Rough size for 834:

| Group                         | Examples                                                                                          | Files |
| ----------------------------- | ------------------------------------------------------------------------------------------------- | ----- |
| Maintenance types             | INS03 021, 001, 024, 025, 030 (audit)                                                             | 6–8   |
| BGN                           | BGN08 2, 4, RX; BGN01 00 and 15                                                                   | 4     |
| Who's covered                 | Subscriber alone, subscriber with dependents in one transaction, dependent-only change            | 4     |
| Coverage and optional loops   | Several HD loops, D8 and RD8 dates, 2310, 2320, 2700, each 2100B–H loop, one file with them all   | 13–14 |
| Envelope (in `x12/envelope/`) | Several GS per ISA, several ST per GS, other delimiters, ISA11 values, one line vs one per line   | 8–10  |
| Invalid                       | Wrong SE/GE/IEA counts, mismatched control numbers, truncated, BOM, unknown segment, invalid code | 12–15 |

About 50 files in all: enough for regression tests, small enough to review by eye. The counts are estimates; each folder's `SOURCES.md` is the actual list. The first slice is smaller: about 9 core lifecycle scenarios for the HCA PEBB sender profile and three carriers (RFC 00002, decisions 7 and 8).

### Builder

The full requirements are in [RFC 00002](00002-x12-834-faker.md). In short:

- **Where it lives:** `packages/x12-834-faker/`, a private TypeScript package that is never published. It has no `@edigami/*` dependencies, enforced by a check: fixtures made with our own parser or serializer would only test the code against itself, so the faker has its own small serializer.
- **Scenarios as fluent code:** each scenario is registered with metadata, `scenario({ id, description, tags }, b => b.addSubscriber(…))`. `.build()` returns a plain, serializable domain model, never X12 text.
- **Layered profiles:** base (TR3 structure) → sender (`hcaPebb` first) → receiver (carrier), each layer citing its source guide.
- **Rendering:** the model becomes segments, then bytes, using a delimiter profile (element, component, repetition and segment separators) and a layout profile (one segment per line, all on one line, CRLF, BOM). The renderer fills in SE01, GE01, IEA01 and the control numbers.
- **Invalid files as mutations:** an invalid fixture is a valid one with one thing broken after rendering: SE01 off by one, the last N bytes cut off, a segment the guide doesn't define. Each records the error the parser should report.
- **Combinations:** one scenario rendered with several profiles or carriers covers many cases cheaply. Commit only the combinations that actually differ.
- **Deterministic:** no system clock; unspecified values come from our own frozen, seeded PRNG, one stream per field path. Running the builder twice gives identical bytes, so CI can check that the committed files are up to date (`pnpm fixtures && git diff --exit-code fixtures/`).
- **Business rules:** each is code with a citation, checked when the model is built and across many seeds.
- **Hand-written cross-check:** 3–5 fixtures are written by hand without the builder, to catch mistakes in the builder itself.

### Outside validation

pyx12 includes a map of 005010X220A1 (`834.5010.X220.A1.xml`), and its `x12valid` command checks files against it. A script, run locally and in CI, checks that every file in `valid/` passes and every file in `invalid/` fails for the expected reason. This is what makes the fixtures trustworthy without the TR3 at hand. pyx12 isn't the official X12 validator, so a disagreement with it calls for a second look, not an automatic verdict. pyx12 is a tool we run; none of its files are committed.

### Expected outputs

- **`.truth.json`** (valid fixtures): the domain model the faker built, with the scenario `id`, seed and profiles. Parser tests compare key facts (who, maintenance type, dates, plans) against it through a small adapter. It is the independent oracle: a parser bug can't hide in it.
- **`.expected.json`** (valid fixtures, once the parser exists): a full snapshot of parser output from Vitest's `toMatchFileSnapshot`, for regression. The first version of each is reviewed by hand before it is committed.
- **`.error.json`** (invalid fixtures): the error the parser should report, for example `{ "kind": "se-count-mismatch", "segment": "SE", "expected": 12, "actual": 13 }`.

### Large files

Files with 10,000+ members, for streaming and performance tests, are generated at test time by the faker with a fixed seed. They are not committed. Parser tests may use the faker as a `devDependency`, but only for large files and many-seed property tests: **if a case deserves a name, it deserves a committed, pyx12-validated fixture.** Streaming output from the faker waits until the parser has a streaming API.

### Order

1. Ground rules, `SOURCES.md` and the `.gitattributes` change.
2. The faker's thin slice and the pyx12 check, including the envelope fixtures, which the faker generates with a minimal 834 body. A few hand-written envelope fixtures are fine in the meantime if x12-core can't wait.
3. Everything after that is listed in [Follow-ups](#follow-ups).

### Risks

- **No TR3 at hand.** The situational rules ("required when…") are in the TR3, which X12 sells. It isn't being bought for now: we rely on the pyx12 map and, per sender profile, the companion guides. Whatever we had to guess from the TR3 is listed in the "Guessed from the TR3" section of [`reference/rules.md`](../x12-834-faker/reference/rules.md#guessed-from-the-tr3), generated from the code. RFC 00002 (decision 3) says when to buy it.
- **Main profile's guide is a draft.** The `hcaPebb` profile follows the HCA PEBB/SEBB guide v4.12, a draft from May 2026 that contradicts itself in places (RFC 00002, decision 3). Its citations change when a final version is published.
- **pyx12 can be wrong.** See [Outside validation](#outside-validation).

## Repo changes this needs

1. **Line endings:** `.gitattributes` has `* text=auto eol=lf`, so Git would rewrite CRLF and no-newline fixtures. Add:

   ```
   fixtures/**/*.x12 -text
   ```

2. **Reading fixtures in tests:** `tsconfig.base.json` includes only the `ES2022` library, with no Node.js types, so a test calling `node:fs` fails `pnpm typecheck`. That restriction is what keeps the published code portable across Node.js, Deno, Bun and browsers, so adding `@types/node` to the shared config isn't an option: it would let library code use Node.js APIs without a type error.

   **Decided:** tests read fixtures with `node:fs/promises` (`readFile`), and the Node.js types come from a test-only tsconfig. In each package that has tests reading fixtures:
   - `tsconfig.json` extends `tsconfig.base.json` and leaves out `src/**/*.test.ts`. It checks the published code, so a Node.js API there fails `pnpm typecheck`.
   - `tsconfig.test.json` extends `tsconfig.json`, includes only `src/**/*.test.ts` and sets `"types": ["node"]`.
   - The package's `typecheck` script runs both: `tsc && tsc -p tsconfig.test.json`.

   Two alternatives were rejected:
   - **Vite's `import.meta.glob('…/*.x12', { query: '?raw', eager: true })`** with the `vite/client` types: it ties tests to a Vite-only feature. Vitest runs on Node.js anyway, and the repo's tooling already reads files with `node:fs/promises`.
   - **A `/// <reference types="node" />` line in each test file:** a reference directive adds the types to the whole `tsc` program, not just the file it's in. The published files in the same program could then use Node.js APIs without a type error.

3. **Fixture tooling:** the faker in `packages/x12-834-faker/` (private, left out of JSR publishing), root scripts `pnpm fixtures` and `pnpm fixtures:check`, and a CI job that runs the faker, the drift check and the pyx12 check. pyx12 needs Python in CI.

## Follow-ups

Work this RFC describes that is still ahead ([RFC statuses](README.md#moving-between-states)).

| Follow-up                                                                                                                                                                | Trigger                                                                                                                                                                                                                        | Tracked in                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Valid catalog rows from the WA Medicaid guide: INS03 `025` (appendix A), 2100F custodial parent, 2100G responsible person, 2310 provider                                 | The `hcaMedicaid` profile (RFC 00002, Milestone 4)                                                                                                                                                                             | —                                                                             |
| Valid catalog rows from the WAHBE 2025 guide: INS03 `025` (§5.4), 2100G responsible person                                                                               | A `wahbe` profile; none is planned yet                                                                                                                                                                                         | —                                                                             |
| Valid catalog rows only Apex shows: 2100D employer, 2310 provider, 2320 coordination of benefits                                                                         | A generic `employer` profile. Apex is for ideas, not rules (RFC 00002, decision 3), so its values would be cited `TR3 (inferred)` and count toward the [TR3 guesses](../x12-834-faker/reference/rules.md#guessed-from-the-tr3) | —                                                                             |
| Deferred: valid catalog rows no guide we have defines: BGN08 `RX`, BGN01 `15`, RD8 dates, 2100E school, 2100H drop-off location, one file with every loop the TR3 allows | Buying the TR3 (RFC 00002, decision 3)                                                                                                                                                                                         | —                                                                             |
| `.expected.json` parser snapshots                                                                                                                                        | Once the parser exists                                                                                                                                                                                                         | [RFC 00003](00003-x12-834-parser.md), decision 8                              |
| Large files (10,000+ members) generated at test time                                                                                                                     | Once the parser exists; streaming output once it has a streaming API                                                                                                                                                           | [RFC 00003](00003-x12-834-parser.md), decision 9; streaming in its follow-ups |
