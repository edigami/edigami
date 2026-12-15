# Plan: thin slice of `@edigami/x12-834`, the parser

Written 2026-12-14. Turns [RFC 00003](../rfc/00003-x12-834-parser.md), decisions 1–10, into small steps. The RFC says what the parser does but not in what order to build it, so this plan adds the order, the missing pieces and the decisions they need. It is the first row of the RFC's Follow-ups.

## How to use this plan

- Each step is one small commit or pull request that leaves `main` green, written test-first.
- Steps 1–8 are a **tracer bullet**: by step 8, one real fixture (`add-subscriber-alone`) is read by `tryParse` from ISA to IEA, checked against its `.truth.json`, and has a reviewed `.expected.json` snapshot that CI checks. Every later step widens a path that already works.
- No parser code is written until this plan is agreed.
- A step that changes a published package (`x12-core`, `x12-834`) adds its changeset in the same commit (G4). The private faker gets none.
- Done means every decision of RFC 00003 maps to at least one step here, every step is marked done, and the RFC's first Follow-ups row points here.

## Decisions and gaps

| #   | Gap                                                                                                                | Needed by | Status                                                                                                                                                                                                                                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------ | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G1  | Final names for the spec types and the issue (RFC 00003 decisions 4 and 5 leave them to the plan)                  | Step 3    | **Decided:** `TransactionSetSpec`, `LoopSpec`, `SegmentUse`, `ElementSpec` for the spec; `X12Issue`, `IssueKind` and `X12Error` for issues. The issue fields keep the RFC's names, `offset`, `segmentNumber` and `transactionSetSegmentNumber` included                           |
| G2  | The time budget for the 10,000-member file (decision 9)                                                            | Step 19   | **Decided in step 19:** 600 ms for the parse alone, about three times the local median of 193 ms (nine runs, 2.4 MB file), so CI doesn't fail on a slow runner. Recorded in the step and in the test                                                                              |
| G3  | Which "key facts" the truth adapter compares (decision 9)                                                          | Step 8    | **Decided:** BGN02 and BGN08; per member INS01–05, REF\*0F, name and birth date; per coverage HD01, HD03, HD04, HD05 and its start and end dates. The adapter maps the faker's `PlainDate` to the ISO string, and nothing else                                                    |
| G4  | Changesets opens a "Version Packages" pull request as soon as a changeset reaches `main`, and merging it publishes | Step 2    | **Decided:** keep that pull request unmerged until step 22, so the rename and the parser ship in one release (decision 10). Each step still adds its own changeset, so the changelog says what each change did                                                                    |
| G5  | The faker becomes a `devDependency` of a published package (decision 9)                                            | Step 1    | **Decided:** `"@edigami/x12-834-faker": "workspace:*"`. Step 1 checks `pnpm pack` and `jsr publish --dry-run`: neither ships a test file, and nothing outside `*.test.ts` imports the faker (a Biome `noRestrictedImports` override on `packages/x12-834/src/**`, tests excepted) |
| G6  | What happens to `splitSegments` and `parseSegment`, both exported by `x12-core` 0.2.0                              | Step 5    | **Decided:** `parseSegment` stays, as the element splitter the reader uses. `splitSegments` is removed: it trims whitespace, which decision 3 forbids, and the new reader replaces it. Its removal goes in the same breaking changeset as the rename                              |

G1 and G3–G6 were decided with this plan on 2026-12-14; G2 was set by the measurement in step 19, the same day.

## Steps

### A. Groundwork

0. **Docs.** Done 2026-12-14: this plan is committed, and RFC 00003's first Follow-ups row points to it in "Tracked in".
1. **Test setup for `x12-834`:**
   - `tsconfig.test.json` giving tests Node's types, as `x12-core` has, so fixture tests can use `node:fs/promises`; `typecheck` runs both configs
   - the faker as a `devDependency` (G5), with one smoke test that builds a scenario from it
   - the Biome override that keeps the faker out of non-test source, and a check that it fires
   - `pnpm pack` and `jsr publish --dry-run` ship no test file (G5)
2. **Envelope rename (decision 10).** In `x12-core`: the four names and constants of the RFC's table, the doc comments, the messages ("GS must sit inside interchange") and the tests. `EnvelopeSpec` and the list of all four keep their names. A changeset: minor, marked breaking, with the table.

### B. Tracer bullet: one fixture from text to snapshot

3. **Issues (decision 5).** In `x12-core`: `X12Issue` with the RFC's fields, `IssueKind` with every kind the RFC lists, `severity` always `'error'`, and `X12Error` holding the list. A test reads every `.error.json` under `fixtures/` and fails on a kind that isn't in `IssueKind`.
4. **ISA reader (decision 3).**
   - the element separator after `ISA`; ISA read by counting its 16 elements; ISA11, ISA16 and the terminator after ISA16
   - issues: `bom` (actual `EF BB BF`), `invalid-isa-length`, `invalid-delimiters`, and `unsupported-version` for an ISA12 other than `00501`. Parsing stops after `bom`, `invalid-delimiters` and `unsupported-version`
   - tests: inline ISA strings for each issue, an ISA with ISA06 unpadded, and every valid envelope fixture's delimiters as its truth lists them
5. **Segment reader (decisions 3 and 7).**
   - a generator that takes chunks of text and yields segments with their elements, `offset` and `segmentNumber`
   - skips only CR, LF or CRLF right after a terminator; a space or tab in an element is data
   - **chunk-boundary guard:** every valid fixture, fed in chunks split inside ISA, inside a segment and between CR and LF, reads the same as whole
   - `splitSegments` is removed (G6), in a changeset
6. **Envelopes on the reader.** `parseEnvelopes` reworked to take the reader's segments and return issues instead of throwing: nesting only, as today. Counts and control numbers wait for step 15. The existing envelope fixture tests move to it. In the changeset of step 2's release.
7. **Spec types and loop matcher (decision 4).** In `x12-core`: the generic spec types (G1) and a matcher that walks them as a state machine, one segment at a time, with no lookahead. It gives `unknown-segment` (with `allowed`) and stays in its loop after one. Tested with a small made-up spec, not the 834's.
8. **The tracer: `add-subscriber-alone`.**
   - in `x12-834`: the `005010X220A1` spec for what that fixture holds (header, 1000A, 1000B, 2000, 2100A, 2300), each entry cited to the HCA guide or `pyx12`
   - the typed model for those loops, glossary names, codes as sent, `D8` dates as ISO strings
   - `tryParse` and `parse`; `parse` throws `X12Error` on any issue
   - the truth adapter (G3), and a test that the fixture parses with no issue and matches its truth
   - its `.expected.json` via `toMatchFileSnapshot`, reviewed by hand before it is committed
   - in the faker: its test for files `pnpm fixtures` doesn't write accepts `foo.expected.json` only beside a valid 834 fixture it writes; the 834 `SOURCES.md` intro gains decision 8's sentence. The drift check is unchanged
   - a check that CI fails on a missing snapshot rather than writing one

### C. Widen the spec and the model

One area per step. Each adds its spec entries with citations, its model fields, and the snapshots and truth checks of the fixtures it can now read. By step 13 all 27 valid 834 fixtures have reviewed snapshots.

9. Dependents, and loops 2100B (incorrect member) and 2100C (mailing address).
10. Loop 2200 (`DSB`, disability).
11. Reporting categories, loops 2700 and 2750 (`LS`, `LX`, `N1*75`, `LE`).
12. The segments and elements still missing from the fixtures, `RD8` dates as `{ start, end }`, `invalid-date`, and the code lists of decision 6 (BGN08, INS03, DMG03, HD03) with their exported code-name tables.
13. **Loops recognized but not read (decision 6):** the openers of 1000C, 2100D–H, 2310, 2320 and 2330, each cited. One `unsupported-loop` issue per loop skipped, skipping until a segment that opens a loop at the same level or higher. Tested on valid fixtures with such a loop added in memory; no new fixture is committed.
14. `isBenefitEnrollment` reimplemented on the reader, with its tests kept.

### D. Envelope checks and invalid fixtures

15. **Counts and control numbers.** SE01, GE01, IEA01, and ST02/SE02, GS06/GE02, ISA13/IEA02, plus `truncated`. Each of the 14 invalid envelope fixtures gives exactly one issue matching its sidecar (decision 5's table); each valid one matches its truth's control numbers and counts.
16. **Versions inside the interchange.** A transaction set whose ST03 or GS08 isn't `005010X220A1` is skipped as `unsupported-version`; the other sets are still read.
17. **The 7 invalid 834 fixtures.** Each gives exactly one issue; `kind`, `segment`, `element` and `actual` match, and the sidecar's `expected` is in `allowed`.

### E. Quality gates

18. **Many seeds (decision 9).** Every scenario built from seeds 1 to 500 parses with no issue and matches its truth. Measure the time; it runs in `pnpm test` unless it is too slow, in which case it moves next to the faker's nightly run.
19. **Large file (decision 9).** A 10,000-member file built at test time and never written to disk; measure, then set the budget (G2). Measured: a 2.4 MB file, parsed in a median of 193 ms over nine runs; the budget is 600 ms, building and rendering left out. One parse alone later failed it under the whole suite's parallel load, so the budget now holds for the fastest of three parses.
20. **TR3 trigger (decision 4).** A test counts the spec entries cited to `pyx12` alone and fails above the limit, saying to buy the TR3. Counted: 21, 18 of them in the loops v1 recognizes but doesn't read; the limit was raised from 10 to 25 (RFC 00003, decision 4).

### F. Docs and release

21. **Docs.** `x12-834`'s README: what it reads, `parse` and `tryParse`, the issue list, the BOM note of decision 3 and what v1 doesn't read; its code example runs as a test, as the faker's quick start does. `x12-core`'s README names the envelopes, the reader and the spec types. Writing it showed that a caller couldn't import `X12Error`, which `parse` throws, from `x12-834`, so `x12-834` now re-exports it, `issueKinds` and the issue types from `x12-core`. Both `jsr.json` files now include `README.md`, which JSR left out, and each README's links are absolute, so they work on npm and JSR; a test checks them.
22. **Release.** Read every pending changeset together, then merge the "Version Packages" pull request (G4). Before it, the published packages became one Changesets fixed group, so they always share a version: this release publishes both as 0.3.0. Update RFC 00003: its first Follow-ups row delivered, so the RFC can move toward DONE.

## Files

- New: `packages/x12-834/src/**` (spec, model, parse), `packages/x12-834/tsconfig.test.json`, `packages/x12-834/README.md`, `fixtures/x12/834/005010X220A1/valid/*.expected.json`, `.changeset/*.md`
- Changed: `packages/x12-core/src/**`, `packages/x12-834/package.json`, `biome.json` (override), `packages/x12-834-faker/src/fixtures.test.ts` and the faker's `SOURCES.md` writer, `docs/rfc/00003-x12-834-parser.md`
- Check, don't change: `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `tsconfig.base.json`

## Checks for every step

- `pnpm lint && pnpm typecheck && pnpm build && pnpm test` pass.
- `pnpm fixtures` leaves `fixtures/` and the generated docs unchanged.
- No fixture from an outside source enters the repo: tests that change a fixture do it in memory.
