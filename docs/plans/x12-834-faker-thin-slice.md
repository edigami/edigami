# Plan: thin slice of `@edigami/x12-834-faker`

Written 2026-12-09. Turns the thin slice's definition of done ([RFC 00002](../rfc/00002-x12-834-faker.md), section 15) into small steps. Section 15 lists what "done" looks like but not the order to get there, so this plan adds the order, the missing pieces and the decisions they need.

## How to use this plan

- Each step is one small pull request that leaves `main` green.
- Steps 1–9 are a **tracer bullet**: by step 9, one real 834 file is generated, committed, checked by pyx12 in CI and covered by the drift check. Every later step widens a path that already works.
- Docs for each builder method, profile and rule land in the step that adds them (RFC 00002, decision 13).
- Done means every checkbox in RFC 00002 section 15 maps to at least one step here and is ticked.

## Decisions and gaps

| #   | Gap                                                                                  | Needed by | Status                                                                                                                                                                       |
| --- | ------------------------------------------------------------------------------------ | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G1  | Which guide is the Level 3 authority for `hcaPebb`                                   | Step 11   | **Decided:** HCA PEBB/SEBB guide v4.12 (draft). Thin-slice health carrier is `ump`; `premera` waits for Medicare retirees. Reinstate (`025`) is dropped.                     |
| G2  | The 9xx SSN group ranges aren't verified against the current IRS publication         | Step 13   | **Decided:** area 900–999, group 01–49 is outside SSN, ITIN and ATIN ranges (IRS Pub 4757). `987-65-432x` is dropped: group 65 is an ITIN group                              |
| G3  | What "commit only combinations that actually differ" means                           | Step 16   | **Decided:** two builds of one scenario differ when they still differ with the carrier's IDs, HD03 and HD04 taken out (`combinations.ts`)                                    |
| G4  | How the hand-written cross-check fixtures are compared with the faker                | Step 29   | **Decided:** byte equality, with every field pinned by override (RFC 00002, decision 10C)                                                                                    |
| G5  | How "fails pyx12 for its recorded reason" maps pyx12 messages to `.error.json` kinds | Step 27   | **Decided:** `REASONS` in `scripts/fixtures-check/check.py` maps each `kind` to a pyx12 error level, code and message pattern; pyx12 must report exactly one error (step 27) |
| G6  | The `.truth.json` contract has no schema or version                                  | Step 15   | **Decided:** `"schemaVersion": 1` plus the `Truth834` type exported by the faker                                                                                             |
| G7  | RFC 00001 and RFC 00002 aren't accepted yet                                          | Step 0    | **Decided:** build on the drafts                                                                                                                                             |

RFC 00001's open question (how tests read fixtures) doesn't block the faker. It matters once parser tests read fixtures.

## Steps

### A. Skeleton and guards

0. **Docs and housekeeping.** Done 2026-12-09:
   - `.gitignore` covers `docs/external-sources/*.xlsx`, because the HCA guide holds real tax IDs and headers
   - RFC 00002 and RFC 00001 record G1, G4 and G7
   - the HCA guide is added to the [834 guide comparison](../external-sources/834-guide-comparison.md)
   - this plan is committed
1. **Package scaffold** `packages/x12-834-faker/`. Done 2026-12-09:
   - `package.json` with `"private": true` and no `jsr.json`
   - `tsconfig.json` extending `tsconfig.base.json` and adding `types: ["node"]` (allowed because the package is private and runs only on Node.js; say so in a comment)
   - one smoke test
   - confirm `release.yml` doesn't run `jsr publish` in it (the workflow names packages one by one)
2. **Independence guard.** Done 2026-12-09:
   - a Biome `overrides` entry with `noRestrictedImports` for `@edigami/*`, scoped to `packages/x12-834-faker/**`
   - a Vitest test asserting `package.json` has no `@edigami/*` dependency
3. **Determinism guard.** Done 2026-12-10: a Vitest test that scans `src/**/*.ts` and fails on `Date.now(`, `new Date()` and `Math.random(`, except inside the test itself.

### B. Tracer bullet: bytes → pyx12 → CI

4. **Calendar dates.** Done 2026-12-10: `PlainDate { year, month, day }`, parse and format `CCYYMMDD`, `addDays`, `addMonths`, `firstOfNextMonth`, `endOfMonth`, `compare`. Tests cover Feb 29 and year-end.
5. **Frozen PRNG.** Done 2026-12-10: `mulberry32` plus a frozen string hash for `rng(seed, path)`. Golden-value tests pin the first outputs, so any change to the PRNG fails loudly.
6. **Segments and serializer.** Done 2026-12-10:
   - `Segment = { id, elements: (string | string[])[] }`
   - a delimiter profile (element, component, repetition and segment separators)
   - a layout profile (one line, LF, CRLF, BOM)
   - ISA fixed-width padding
   - golden-string tests
   - the serializer rejects a value that contains a delimiter or a line break, because X12 has no escaping, and drops trailing empty elements and components
7. **Envelope renderer.** Done 2026-12-10: takes transaction sets plus `asOf` and returns ISA/GS/ST…SE/GE/IEA, filling in SE01, GE01, IEA01 and matching control numbers. Tests cover the counts and the matching. GS06 counts groups from 1; ST02 counts transaction sets from `0001` across the interchange.
8. **First fixture, hand-assembled.** Done 2026-12-10:
   - "add a subscriber alone" as a hard-coded segment list, with no builder yet
   - a CLI (`src/cli.ts`, root script `pnpm fixtures`) writes it to `fixtures/x12/834/005010X220A1/valid/`
   - `.gitattributes` gets `fixtures/**/*.x12 -text`
   - `fixtures/README.md` states the provenance rules
   - `pnpm fixtures` runs `src/cli.ts` with Node.js type stripping (Node 22.18 or later), so it needs no extra dependency; a Vitest test also fails when a committed fixture differs from what the faker builds
9. **pyx12 gate.** Done 2026-12-10:
   - `scripts/fixtures-check/` (Python, pinned `requirements.txt`) validates every file in one process
   - root script `pnpm fixtures:check`
   - a CI job with `actions/setup-python` runs `pnpm fixtures`, the drift check (`git diff --exit-code fixtures/`) and `pnpm fixtures:check`
   - **measure pyx12's time per file** and record it; step 28 needs it
   - pyx12 4.1.0 passes `add-subscriber-alone.x12` unchanged
   - measured: about 0.2 s to start, then 40–75 ms per 18-segment file (about 60 ms on average; 500 files in 32 s). Details in `scripts/fixtures-check/README.md`
   - the script calls pyx12's `x12n_document` directly, because `x12valid` exits with 1 even when a file passes and writes a `.997` file next to the input
   - the drift check also fails on new files that were never committed, which `git diff` alone misses

### C. Domain model and builder

The fixture from step 8 must stay byte-identical through this phase; the drift check proves it.

10. **Domain model and renderer.** Done 2026-12-10:
    - model types: header, sponsor (1000A), payer (1000B), and members with INS, REF, NM1, DMG, HD and DTP
    - a test that the model survives a JSON round trip
    - a renderer from model to segments, replacing step 8's hard-coded list
    - `Enrollment834` in `src/model.ts` also carries `asOf`, `time`, the envelope parties (ISA05–08, ISA15, GS02–03) and the address (N3/N4), because the step 8 fixture has them
    - codes stay as X12 strings (`021`, `HLT`), so the model reads like the guide; dates are `PlainDate`s
    - `render834()` returns ISA…IEA and `render834Body()` the segments between ST and SE; the renderer only maps fields and makes no choices
    - the round-trip test uses `toStrictEqual`, so an optional field set to `undefined` fails it
11. **Profiles.** Done 2026-12-10:
    - `base`, `hcaPebb` (citing `HCA-4.12 #…`) and `ump` (`HLT`)
    - precedence scenario > receiver > sender > base, tested at each level
    - placeholder IDs (`EDIGAMI-…`), never the real tax IDs from the guide
    - in `src/profiles/`: every value is `{ value, source }`; `resolveProfile()` returns the values plus each one's layer and citation; `base` sets every value, so nothing resolves unset
    - a receiver is typed to its sender, and a mismatch fails at compile time and at run time; `ump` declares its lines (`HLT`) and plans, which the builder will enforce
    - deliberate departures from the guide, noted in `hca-pebb.ts`: ISA05/07 stay `ZZ` (placeholders aren't tax IDs, #8/#10 say `30`), and the sponsor name stays a placeholder (#56 conflicts with the examples). UMP's plan code stays `EDIGAMI-UMP-CLASSIC`; the guide's is `U`
    - **For step 12:** `hcaPebb` sets INS08 to `AC` (#75), but the step 8 fixture has `FT`. Either the scenario overrides INS08 to `FT`, or step 12 changes the fixture on purpose. Every other resolved value matches the fixture; a test checks this
    - `reference/profiles.md` isn't generated yet; it can come with step 14's generator
12. **Builder v1 and scenario registry.** Done 2026-12-10:
    - `Transaction834Builder` with `addSubscriber()`, `addCoverage()` and `.build()`
    - `scenario({ id, description, tags }, b => …)`
    - the CLI loops over the registry
    - step 8's file becomes a scenario
    - in `src/builder.ts`: `file({ asOf, time, reference, action })` sets the header; `addSubscriber(input, m => m.addCoverage(…))` fills INS01/02, and INS08 and REF\*1L come from the profiles unless the input gives them. Version 1 has no seeded defaults, so the scenario gives every other member field
    - `addCoverage()` refuses a line the receiver doesn't offer and a plan it doesn't have under that line
    - the scenario metadata also carries `profiles: { sender, receiver, overrides }`, so a truth file can record them (step 15). The registry is `src/scenarios/index.ts`; the fixture's file name is the scenario `id`
    - INS08: the scenario pins `FT` as a scenario override, so the fixture keeps its bytes. Dropping the override changes the fixture to `AC` on purpose
    - step 8's hand-written model moves to `src/sample-model.ts`. It is the oracle the builder must match exactly, and the renderer tests start from it
13. **Seeded defaults and synthetic identity.** Done 2026-12-10:
    - one random stream per field path
    - names with the `TEST` marker, 9xx SSNs, 555-01xx phone numbers, `example.com` emails
    - a frozen list of WA cities, ZIP codes and county codes
    - tests for the marker, the SSN ranges, and "adding a field changes only that field"
    - G2 verified first; RFC 00002 decision 14 now drops `987-65-4320`–`4329` (group 65 is an ITIN group), so hand-written fixtures use the same 900–999/01–49 range
    - `src/identity.ts` (names, SSNs, phones, emails, addresses) and `src/wa-places.ts` (20 cities, one ZIP each, FIPS county codes). Both lists are frozen, append only
    - the builder takes `{ seed }` (default 0); a scenario has `seed` and `build(seed?)`, ready for step 28. Paths look like `member[0].dmg.birthDate`
    - in `SubscriberInput`, only INS03–05 are required. A given name is used whole; demographics fill per field; `ssn: null` and `address: null` leave them out. REF\*0F defaults to the SSN. Subscribers are 22–64 on `asOf`; gender is `F` or `M` (`U` by override)
    - one last name in six has an apostrophe, one in six a hyphen; half have a middle initial; one address in five has a second line. Suffixes and maximum-length names wait for a model field (NM107) and a scenario that needs them
    - phones, emails and county codes aren't in the model yet (no PER or N406); the generators wait for the step that adds them
    - 40 files built from defaults only (3 subscribers each) pass pyx12; the registry test also checks every scenario's members with 4 seeds
    - the step 8 fixture is unchanged: its scenario still gives every field
14. **Rule engine.** Done 2026-12-10:
    - `rule(id, { source, description, senders? }, check)` in `src/rules.ts`; `check` returns one message per problem. `.build()` runs every rule that applies to the sender, in order, and throws a `RuleViolationError` naming the rule id, its source and each problem
    - `senders` limits a rule to the sender profiles whose guide states it (an HCA row is no rule for WAHBE); left out, a rule applies to every sender
    - three rules: `audit-uses-030-xn` (HCA-4.12 #41, #70, #71, #190, `hcaPebb` only: an audit file uses only `030`/`XN` and HD01 `030`, a changes-only file never uses `030`), `coverage-ends-on-or-after-start` and `born-by-coverage-start` (both `(inferred)` from the DTP rows, every sender)
    - "coverage starts on the first of a month" waits: a newborn’s coverage usually starts on the birth date, so the rule needs a cited exception first
    - `pnpm fixtures` also writes `docs/x12-834-faker/reference/rules.md` (`src/reference.ts`); the CI drift check and the fixtures test cover it
15. **Sidecars:** `.truth.json` (with G6's `schemaVersion`) and a generated `SOURCES.md`. Done 2026-12-10:
    - `src/truth.ts`: `Truth834` is `{ schemaVersion: 1, scenario: { id, description, tags }, seed, profiles: { sender, receiver, overrides }, model }`; profiles are recorded by name, `overrides` is `{}` when the scenario pins none. `truthOf()` and `formatTruth()` (two-space JSON, final newline) are exported
    - `fixtures()` writes each valid scenario's `.x12` and `.truth.json` from one build, then `fixtures/x12/834/005010X220A1/SOURCES.md`: one table row per fixture with its description, tags, profiles, seed and "synthetic, written for edigami". Hand-written fixtures get rows in step 29; grouping rows by coverage area waits until there are enough to group
    - a test fails if any file under `fixtures/` other than its README isn't one `pnpm fixtures` writes, so a file left behind by a renamed scenario fails the tests
    - `biome.json` turns the formatter off for `fixtures/**`: the generator owns those bytes, and Biome would collapse the JSON arrays
    - G6 decided as the default

### D. Widen the corpus

One scenario or capability per pull request. Each adds its scenario, any new builder method with TSDoc (including its X12 mapping), its rules with citations, and passes pyx12.

16. Receivers `deltaCare` (`DEN`) and `eyeMed` (`VIS`); a test that a dental carrier refuses `HLT`; decide G3 and apply it. Done 2026-12-10:
    - `src/profiles/delta-care.ts` and `eye-med.ts`, thin like `ump`: IDs, one line, one plan, cited to HCA-4.12. IDs are `EDIGAMI-DELTA` and `EDIGAMI-EYEMED`; plan codes are placeholders (the guide's HD04 codes are `4` and `T2P`). `src/profiles/index.ts` registers `receivers = [ump, deltaCare, eyeMed]`
    - `addCoverage()` throws a `CoverageRefusedError`; tests show `deltaCare` and `eyeMed` refusing `HLT`. HD03 defaults to the receiver's only line and HD04 to its first plan under the line, so a scenario that leaves both out is carrier-neutral. `add-subscriber-alone` now does, with unchanged bytes
    - G3: two builds of one scenario actually differ when their models still differ after `withoutCarrier()` takes out ISA08, GS03, 1000B N102/N104 and each HD03/HD04. A parser reads those the same way for every carrier. `Scenario.build(seed, receiver)` builds for another carrier of the same sender; `combinations()` reports each as `same`, `differs` or `refused` (the scenario pins a line the carrier lacks)
    - applied: a registry test fails if a combination that differs isn't committed as its own scenario with `combinationOf` naming the original. Today every combination is `same`, so no new fixture is committed; `SOURCES.md` says why
    - a scratch run built `add-subscriber-alone` for all three carriers with 3 seeds; all 9 files pass pyx12. It caught `EDIGAMI-DELTACARE` overflowing ISA08 (15 characters), so a profile test now checks the ISA and GS ID widths. That test also caught the base profile's `EDIGAMI-RECEIVER` (16 characters), now `EDIGAMI-RCVR`; every receiver overrides it, so no fixture changes
    - the first real difference is known: the guide sends DeltaCare a master policy number (REF\*38, HCA-4.12 #45). Once the model has REF\*38, `deltaCare` sets it and its combinations start to differ
    - closes RFC 00002 section 15, Builder: "Fluent builder with sender `hcaPebb` and receivers `ump`, `deltaCare`, `eyeMed`; a dental carrier refuses `HLT`"
17. `addDependent()` and the scenario "add a subscriber with dependents". Done 2026-12-10:
    - `addDependent(input, coverages?)` adds a dependent of the subscriber added last, in file order, and throws if there is none. `DependentInput` requires INS02 (`01` spouse, `19` child, `10` foster child, `53` partner, HCA-4.12 #69) and INS03–05, like `SubscriberInput`
    - a dependent repeats the subscriber's REF\*0F and REF\*1L (HCA-4.12 #81, #85) and carries no INS08. By default it takes the subscriber's last name and address and gets a generated `TEST` first name, middle initial and 9xx SSN. `ssn: null` and `address: null` leave them out; a given name is used whole
    - generated birth dates: a spouse or partner is 22–64 on `asOf`; a child or foster child is 0–25, never after `asOf`, and at least 16 years younger than the subscriber (RFC 00002, decision 5). A subscriber under 16 can't get a generated child: the build says so. `daysBetween()` joins the date helpers
    - new rule `household-shares-coverage-level` (HCA-4.12 #194, inferred: HD05 is FAM-COMPOSITION): in a household, every coverage in one line has the same HD05. Every sender
    - scenario `add-subscriber-with-dependents`: employee, spouse and two children on `FAM`, in a changes-only file; the younger child has no SSN. Identities are seeded defaults, and the scenario is carrier-neutral: `deltaCare` and `eyeMed` come out `same`, so only `ump`'s file is committed (G3)
    - pyx12 passes the fixture, the scenario for all three carriers with 3 seeds (with `add-subscriber-alone`, 18 files), and 40 seeds for `ump`
    - open, for the user: HCA-4.12 #75 says INS08 is `AC` "on all records", which may mean dependents too; the model keeps INS08 for subscribers only. And INS04 `28` (initial enrollment, used by both scenarios) isn't in the guide's INS04 list (01, 02, 03, 04, 07, 09, 20, 21, 22, XN)
    - RFC 00002 section 15: moves "~9 scenarios" forward (2 of ~9); closes no checkbox
18. Demographic change, `001`, in a changes-only file (`BGN08=2`). Done 2026-12-10:
    - the change is a last-name change, so the old name goes in loop 2100B (NM1\*70, HCA-4.12 #150–165) and 2100A's NM101 becomes `74`, corrected insured (#151). `Member.incorrect` (`IncorrectMember`: name, optional SSN and DMG) is the model's 2100B; the renderer writes NM1\*70 and, if given, its DMG after 2100A's DMG
    - `SubscriberInput` and `DependentInput` take `incorrect?: IncorrectInput`. Fields given are kept and the rest copy the member's current values; `incorrect: {}` keeps the first and middle name and generates a different `TEST` last name (stream `member[i].incorrect.name.last`). The old SSN and DMG are left out unless given. Adding `incorrect` changes no other generated value. `lastName()` is split out of `personName()` with unchanged output
    - new rule `incorrect-member-on-change` (HCA-4.12 #70, #150, #161, inferred): a member with loop 2100B has INS03 `001`, and 2100B differs from 2100A in a value it carries. Every sender
    - scenario `change-subscriber-name`: an enrolled employee (EMP since 2026-01-01) with INS `001`/`XN`/`A` and HD01 `001`; the coverage itself doesn't change, but HCA-4.12 #189 makes the HD loop required. Identities are seeded defaults; carrier-neutral, so `deltaCare` and `eyeMed` come out `same` (G3) and only `ump`'s file is committed. The other fixtures are byte-identical
    - pyx12 passes the fixture, every scenario for all three carriers with 3 seeds (27 files), and 40 seeds of the new scenario
    - open, for the user: INS04 is `XN` (notification only), because the guide's INS04 list (#71) has no code for a demographic change. The TR3's code is `25` (change in identifying data elements). Also, the guide has no DTP\*303 (maintenance effective date) row, so the file doesn't say when the name changed
    - RFC 00002 section 15: moves "~9 scenarios" forward (3 of ~9); closes no checkbox
19. Add a dependent to an existing subscriber. Done 2026-12-10:
    - no new builder method: `addSubscriber()` then `addDependent()` already sends an enrolled subscriber with a new dependent. The subscriber is a change (INS `001`/`XN`/`A`, HD01 `001`) because the family's coverage level moves to `ECH` (HCA-4.12 #70, #190, #194); the dependent is an addition
    - new rule `dependent-shares-subscriber-plan` (HCA-4.12 #193, #194, #197, inferred): each dependent coverage (HD03 and HD04) is one the subscriber also carries in the file. HD05 is the family's composition, and a dependent-only account still sends the subscriber's ended coverage, so the plan is the family's. Every sender
    - scenario `add-dependent-to-subscriber`: a newborn (INS `021`/`02` birth, in the guide's INS04 list) joins an employee enrolled since 2026-01-01, both on `ECH`; the child is covered from the pinned birth date 2026-11-24 and has no SSN. Other identities are seeded defaults, so the subscriber matches `change-subscriber-name`'s (same seed and member path). Carrier-neutral: `deltaCare` and `eyeMed` come out `same` (G3), so only `ump`'s file is committed. The other fixtures are byte-identical
    - pyx12 passes the fixture, every scenario for all three carriers with 3 seeds (36 files), and 40 seeds of the new scenario
    - open, for the user: the subscriber's DTP\*348 stays the coverage's original start (2026-01-01). With no DTP\*303 row in the guide, only the child's DTP\*348 says when `ECH` starts; a carrier might instead expect the subscriber's DTP\*348 to be the new level's start
    - RFC 00002 section 15: moves "~9 scenarios" forward (4 of ~9); closes no checkbox
20. Terminate a subscriber (`024`). Done 2026-12-10:
    - no new builder method or model field: `addCoverage({ end })` already writes DTP\*349 after DTP\*348
    - new rule `termination-reason-03-or-14` (HCA-4.12 #71, stated): a member with INS03 `024` has INS04 `03` (involuntary) or `14` (voluntary). `hcaPebb` only
    - new rule `termination-ends-coverage` (HCA-4.12 #70, #190, #197, inferred): a member with INS03 `024` has every HD01 `024`, and a coverage with HD01 `024` has DTP\*349. Every sender. An end date without `024` stays allowed: the guide's audit file may send DTP\*349 on the subscriber of a dependent-only account (#197)
    - scenario `terminate-subscriber`: an employee enrolled on `EMP` since 2026-01-01 leaves voluntarily (INS `024`/`14`/`A`, HD01 `024`), covered through 2026-12-31; DTP\*348 keeps the original start (#197: "Change file uses both"). INS05 stays `A` (#72: "A=Active for all records"). Identities are seeded defaults, so the employee matches `change-subscriber-name`'s. Carrier-neutral: `deltaCare` and `eyeMed` come out `same` (G3), so only `ump`'s file is committed. The other fixtures are byte-identical
    - pyx12 passes the fixture, every scenario for all three carriers with 3 seeds (45 files), and 40 seeds of the new scenario
    - open, for the user: the guide's INS04 `03` means "involuntary", but in the TR3 `03` is death (TR3 involuntary reasons are codes like `07` termination of benefits or `08` termination of employment); the scenario uses `14` (voluntary withdrawal), which means the same in both. The guide's member-level DTP\*357 (coverage end date, #110, situational) isn't in the model, so the file says when coverage ends only in loop 2300
    - RFC 00002 section 15: moves "~9 scenarios" forward (5 of ~9); closes no checkbox
21. Terminate only a dependent (`024`). Done 2026-12-10:
    - no new builder method, model field or rule: `addDependent()` with INS03 `024` and `addCoverage({ end })` already send it, and step 20's `termination-reason-03-or-14` and `termination-ends-coverage` already check it
    - scenario `terminate-dependent`: an employee on `ESP` since 2026-01-01 takes their spouse off health coverage. The spouse leaves voluntarily (INS `024`/`14`/`A`, HD01 `024`), covered through 2026-12-31; DTP\*348 keeps the original start (HCA-4.12 #197). The subscriber is sent as a change (INS `001`/`XN`/`A`, HD01 `001`) because the family moves to `EMP` (HCA-4.12 #70, #190, #194), the reverse of step 19. Identities are seeded defaults, so the employee matches `change-subscriber-name`'s. Carrier-neutral: `deltaCare` and `eyeMed` come out `same` (G3), so only `ump`'s file is committed. The other fixtures are byte-identical
    - pyx12 passes the fixture, every scenario for all three carriers with 3 seeds (54 files), and 40 seeds of the new scenario
    - open, for the user: `household-shares-coverage-level` makes the spouse's ended coverage carry the family's new level (`EMP`), not the `ESP` it had while it ran. That fits #194's FAM-COMPOSITION, but a carrier might expect `ESP` on the ended coverage. As in step 19, with no DTP\*303 row the file says when `EMP` starts only through the spouse's DTP\*349
    - RFC 00002 section 15: moves "~9 scenarios" forward (6 of ~9); closes no checkbox
22. Cancel, where coverage never started (`024`, end date equals start date). Done 2026-12-10:
    - no new builder method, model field or rule: `addCoverage({ end })` with `end` equal to `start` already sends it. `coverage-ends-on-or-after-start` already allows equal dates, and step 20's `termination-reason-03-or-14` and `termination-ends-coverage` check the rest
    - scenario `cancel-subscriber`: an employee whose `EMP` coverage would start on 2027-01-01 withdraws before it starts (INS `024`/`14`/`A`, HD01 `024`), with DTP\*348 and DTP\*349 both 2027-01-01 (RFC 00002 decision 8; HCA-4.12 #70, #71, #72, #190, #197). Identities are seeded defaults, so the employee matches `change-subscriber-name`'s. Carrier-neutral: `deltaCare` and `eyeMed` come out `same` (G3), so only `ump`'s file is committed. The other fixtures are byte-identical
    - pyx12 passes the fixture, every scenario for all three carriers with 3 seeds (63 files), and 40 seeds of the new scenario
    - open, for the user: the guide has no cancel code, so a cancel is told from a one-day termination only by convention (end = start, RFC 00002 decision 8); a carrier could read it as one day of coverage. The reason is `14` (voluntary), the same open question about INS04 as step 20. No earlier file in the set enrols this employee for 2027, so the cancel stands alone
    - RFC 00002 section 15: moves "~9 scenarios" forward (7 of ~9); closes no checkbox
23. Dropped: reinstate (`025`) isn't in the HCA guide. The number is kept so later references stay valid.
24. Monthly full audit file: several households, `BGN08=4`, every member `030`. Done 2026-12-10:
    - no new builder method, model field or rule: `file({ action: '4' })` already sets BGN08, `addSubscriber()` already starts a new household, and step 14's `audit-uses-030-xn` already checks INS03 `030`, INS04 `XN` and HD01 `030`
    - scenario `monthly-audit`: the full file on 2026-12-01 (BGN08 `4`, HCA-4.12 #41), with four households, one for each coverage level so far (HCA-4.12 #194): an employee alone (`EMP`); an employee, spouse and two children (`FAM`); an employee and spouse (`ESP`); an employee and a baby born 2026-08-14 (`ECH`, the baby covered from birth). Every member is INS `030`/`XN`/`A`, every coverage HD01 `030` with DTP\*348 only (HCA-4.12 #70, #71, #72, #190, #197). Adult identities are seeded defaults; the children's birth dates, and their parent's in the family, are pinned so every seed passes `born-by-coverage-start` and has a parent at least 16 years older. Carrier-neutral: `deltaCare` and `eyeMed` come out `same` (G3), so only `ump`'s file is committed. The other fixtures are byte-identical
    - pyx12 passes the fixture, every scenario for all three carriers with 3 seeds (72 files), and 40 seeds of the new scenario
    - open, for the user: no rule forbids DTP\*349 in an audit file. The guide allows it only "on subscriber of dep only acct" (#197), and the thin slice has no dependent-only account to define that by, so the rule waits for one. Seeded identities are per member path, so the first employee here is the same person as in the change scenarios; the audit isn't meant to agree with them as a story. Audit files for UHC hard-code a different REF02 (#45), which matters only when a UHC receiver exists
    - RFC 00002 section 15: with this, every scenario in decision 8 exists in its mode across the 3 carriers ("~9 scenarios", 8 scenarios covering all 9 items: the daily changes-only item is the mode of the other 7)

### E. Envelope and invalid fixtures

25. Envelope fixtures in `fixtures/x12/envelope/valid/`, each with a minimal 834 body: several GS, several ST, other delimiters, ISA11 values and every layout. Done 2026-12-10:

- `src/envelope-fixtures.ts` lists 9 cases (RFC 00001 asks for 8–10): one set with LF, one line and CRLF; three sets in one group; two groups; two groups of two sets; `|` and `>` separators; `{` in ISA11; and every delimiter changed (`!`, `\`, `}`, `|`) on one line
- each transaction set is a registered scenario's 834 body (`render834Body`), so pyx12 checks every set and BGN02 tells the sets apart; `envelopeParties()` moved out of `render834` so both use the same sender and receiver values
- each `.x12` file gets a `.truth.json` (`EnvelopeTruth`, `schemaVersion: 1`) read back from the rendered segments: delimiters, layout, ISA13, and each group's and set's control number and SE01; plus a generated `SOURCES.md` for the folder
- no file has a BOM: it isn't valid X12, and RFC 00001 lists it with the invalid files
- the serializer's delimiter guard refused `'` as a segment terminator, because a seeded surname is `O'TESTPOPLAR`; that case uses `|`
- pyx12 passes all 9; copies of three of them with SE01 off by one fail, so pyx12 really reads the other delimiters and CRLF

26. Post-render mutator API and the `.error.json` writer. Done 2026-12-10:

- `src/mutate.ts`: the pipeline is build → render → mutate → serialize. A `Mutation` takes a segment list and returns a new one; `setElement` (1-based position, as in `SE01`, with a value or a function of the current one), `removeSegment` and `insertAfter` pick their segment with a `SegmentRef` (`{ id, nth }`, `nth` from 1, negative from the end), and `mutate` applies them in order without changing its input
- the serializer still runs after the mutations, so it still refuses delimiters inside values and a wrongly sized ISA; breaks in the text itself (cut-off bytes) wait for the invalid fixtures that need them
- `src/invalid.ts`: `invalidFixtures()` writes a case's `invalid/<id>.x12` and its `.error.json` (`ExpectedError`, `schemaVersion: 1`: the fixture's id, description and tags, and the error's `kind`, `segment`, `element`, `expected` and `actual`, as RFC 00002 section 9 shows). It refuses a case with no mutations, or whose mutations leave the file as it was. `ErrorKind` starts with the two kinds step 27 needs: `se-count-mismatch` and `group-control-number-mismatch`
- no fixture is written yet, so `pnpm fixtures` doesn't change; files written by the API to a scratch folder (SE01 + 1, GE02 ≠ GS06) fail pyx12

27. 2–3 invalid envelope mutations (wrong SE01, GS06/GE02 mismatch); `fixtures:check` expects each to fail for its mapped reason (G5). Done 2026-12-10:

- `src/envelope-fixtures.ts` lists 3 invalid cases, each a valid envelope case with one element changed: `se-count-one-too-many` (SE01 + 1, LF), `se-count-one-too-few-other-delimiters` (the second set's SE01 − 1, every delimiter changed, one line) and `ge02-repeats-first-group` (the second group's GE02 is `1`, its GS06 `2`). Each reads its expected value from the valid segments, so the `.error.json` can't drift from the file
- `pnpm fixtures` writes them to `fixtures/x12/envelope/invalid/` with their `.error.json`, and the envelope `SOURCES.md` lists them in a second table; a test checks that every invalid `.x12` has a `.error.json` and every valid one a `.truth.json`
- G5: `check.py` reads pyx12's JSON error report (`fd_json`). For an invalid file pyx12 must report exactly one error, and the `REASONS` table maps the sidecar's `kind` to its level, code and message pattern, with the expected and actual values filled in: `se-count-mismatch` is transaction error `4`, `group-control-number-mismatch` group error `4`. A missing sidecar or an unmapped kind fails. Copies with a swapped kind, a wrong expected value, no sidecar and an unknown kind all fail the check
- RFC 00001's coverage listed CRLF line endings under invalid files, but pyx12 passes `one-set-crlf` and X12 ends segments with the terminator, not a newline. **Decided 2026-12-10:** CRLF is valid layout, and RFC 00001 now lists it under the envelope cases. A BOM file waits for the invalid catalog

### F. Quality gates

28. Many-seed property test: every scenario with N seeds, through the invariants and one pyx12 batch. Choose N, and whether it runs on every pull request or nightly, from step 9's measurement. Done 2026-12-10:

- measured: the 8 scenarios × 500 seeds build in about 4 s; pyx12 checks the 4,000 files in 229 s (about 57 ms each), and every one passes
- N and cadence: Vitest checks all 500 seeds of every scenario on every pull request (`seeds.test.ts`, about 4 s). pyx12 checks seeds 1–50 on every pull request (`prSeedCount`, about 20 s in the `fixtures` job) and 500 nightly (`propertySeedCount`, `.github/workflows/nightly.yml`, about 4 minutes), each night from another first seed (`GITHUB_RUN_NUMBER × 500 + 1`) so the nights cover new seeds. **Changed 2026-12-10:** pyx12 took about 3 minutes for all 500 seeds locally, so the `fixtures` job now checks seeds 1–500 on every pull request and `prSeedCount` is gone; the nightly run still checks 500 new seeds
- `src/seeds.ts`: `seedsIn`, `seededFixture` (`valid/<id>.seed-<n>.x12`, laid out like the committed fixture) and `seededFixtures`, which leaves out a file the same as an earlier one of its scenario: `add-subscriber-alone` pins every value, so it gives one file, not 50
- the invariants, for every seed: the business rules pass; the same seed gives the same bytes; the scenario's own seed gives the committed fixture; SE01, SE02, GE01, GE02, IEA01 and IEA02 are right and ISA is 106 characters; no segment ends with an empty element; only printable ASCII and LF; the truth survives JSON (every 50th seed); every seed gives a different file, except for `add-subscriber-alone`. SE01 off by one in the renderer fails the test for all 8 scenarios
- `pnpm fixtures:seeds <folder> [--from N] [--count N]` (`src/seeds-cli.ts`) writes the batch; it refuses a `valid/` folder that already holds files. `check.py` gets `--quiet`, which prints only wrong results and the summary

29. 3–5 hand-written cross-check fixtures, a byte-equality test for each (G4), and rows in `SOURCES.md`. Done 2026-12-10:

- four files in `fixtures/x12/834/005010X220A1/valid/`, written by hand from the HCA guide without running the faker, each pyx12-valid: `cross-check-add-family-dental` (`deltaCare`: spouse and child, a two-line address, a middle name, a child without an SSN), `cross-check-terminate-vision-involuntary` (`eyeMed`: INS04 `03`, DTP*348 and DTP*349, no address), `cross-check-correct-dependent-identity` (`ump`: NM1*74, then loop 2100B with the wrong name, SSN and birth date) and `cross-check-audit-two-households` (`ump`: BGN08 `4`, `030`/`XN`, two group numbers). SSNs come from 987-01-4320 to 987-01-4329, inside decision 14's 900–999/01–49 range (they first used 987-65-432x, which decision 14 rules out; fixed 2026-12-10, and a test now checks every SSN in these files)
- `src/cross-checks/`: one scenario per file, with every member field, line and plan given, and every profile value pinned by override (`pinnedValues()`)
- `src/cross-checks.test.ts`: for each, the faker's output equals the committed file byte for byte (G4); seeds 1, 834 and 2^32 − 1 give the same bytes, so no seeded default reaches the file; the overrides cover every profile key; the file is LF, printable ASCII, one segment per line. All four matched on the first build. A date changed in a file, and NM1*70 rendered as `71`, each fail the test
- `pnpm fixtures` writes their `.truth.json` sidecars and `SOURCES.md` rows (source: hand-written), never the `.x12` files; `handWrittenPaths()` lets the fixture tests count them as listed files, and a test checks `pnpm fixtures` never writes one
- `fixtures/README.md` gets a "Hand-written files" section: when the test fails, fix whichever side is wrong, never copy the faker's output into the file

### G. Docs

30. Package `README.md`, `docs/x12-834-faker/concepts/` (glossary, correctness levels, profiles, determinism) and `architecture.md`. Done 2026-12-10:
    - `packages/x12-834-faker/README.md`: what the faker is, the three commands, a quick start and links into the docs
    - `docs/x12-834-faker/concepts/`: `glossary.md` (X12 terms in file order, then faker terms, each a heading so other docs link to it), `correctness-levels.md` (the three levels, their authorities and which check covers each), `profiles.md` (layers, the 15 values, citations, receivers typed to a sender, combinations, departures from the guide) and `determinism.md` (seeds, one stream per field path, `asOf` and `PlainDate`, the banned calls, when a fixture changes)
    - `docs/x12-834-faker/architecture.md`: guarantees, the build → render → mutate → serialize pipeline, a module map, what `pnpm fixtures` writes, the checks, and the main decisions with their RFC 00002 numbers
    - the quick start is `src/examples/quick-start.ts`, which imports the package by its own name, as a consumer would. `biome.json` now exempts `@edigami/x12-834-faker` itself from the faker's `@edigami/**` import ban; `@edigami/x12-core` is still refused. Its output passes pyx12
    - `src/docs.test.ts`: the README's `ts` block is the example file byte for byte, its `text` block is what the example builds, and every relative link in the README and `docs/x12-834-faker/`, anchors included, leads to a file and heading that exist. A changed seed, a stale output block and a misspelled anchor each fail it
31. `how-to/` guides, with their code examples run as Vitest tests. Done 2026-12-10:
    - `docs/x12-834-faker/how-to/`: `add-a-scenario.md`, `add-a-receiver-profile.md`, `add-a-business-rule.md`, `support-a-newer-guide.md` and `make-an-invalid-fixture.md`, each a numbered list of steps with the commands to run and what each check catches. The package README links them
    - each guide's code is a file in `src/examples/`, written with relative imports so it can be copied into `scenarios/`, `profiles/` or `rules.ts` as is: a domestic-partner scenario (INS02 `53`, which no fixture has yet), a Davis Vision receiver, a `subscriber-is-self` rule (HCA-4.12 #68, #69), a `citations()` lister for re-checking against a new edition, and an SE01-two-too-few invalid envelope case. None is registered, so `fixtures/` doesn't change
    - `src/how-to.test.ts` runs each example: the scenario builds the same file every time and for every carrier, the receiver resolves with citations and builds vision coverage, the rule passes every registered scenario and cross-check and fails a dependent sent as self, the lister finds the v4.12 citations, and the invalid case records SE01 two below the right count. The domestic-partner file and the Davis Vision build pass pyx12, and the invalid file fails for its recorded reason (checked locally; they aren't fixtures)
    - `src/docs.test.ts` now also checks that the five guides exist, that each `ts` block in a guide is an example file byte for byte, and that every example is shown somewhere. An edited example, an example no doc shows and a changed rule citation each fail it
32. `docs/x12/834-primer.md`, with an annotated sample generated from a real scenario, added to the drift check. Done 2026-12-10:
    - the primer is written by hand: what an 834 is, implementation and companion guides, segments, elements and delimiters, the three envelopes, the header and member loops. It ends with a sample read line by line
    - the sample is the `add-dependent-to-subscriber` fixture (a subscriber change and a newborn added, 27 segments), between two markers that `pnpm fixtures` rewrites from `src/primer.ts`; prose outside the markers is kept. Each row's meaning is read from the segment's values, and a segment, code or loop `primer.ts` has no words for fails `pnpm fixtures`. The table is padded the way Biome formats it, so `pnpm lint` passes on generated output
    - CI's drift check now covers `docs/x12/834-primer.md`, and `src/primer.test.ts` catches the same drift in `pnpm test`. A hand edit inside the block, a changed scenario and a missing marker each fail; edits outside the block survive `pnpm fixtures`
    - the glossary's drift-check entry, the architecture module table and the package README name the primer, and `src/docs.test.ts` checks its links

## Files

- New: `packages/x12-834-faker/**`, `fixtures/**`, `scripts/fixtures-check/**`, `docs/x12-834-faker/**`, `docs/x12/834-primer.md`
- Changed: root `package.json` (scripts), `biome.json` (override), `.gitattributes`, `.github/workflows/ci.yml` (Python and fixtures job)
- Check, don't change: `.github/workflows/release.yml`, `tsconfig.base.json`

## Checks for every step

- `pnpm lint && pnpm typecheck && pnpm build && pnpm test` pass.
- From step 8: `pnpm fixtures && git diff --exit-code fixtures/ docs/x12-834-faker/reference/` is clean.
- From step 9: `pnpm fixtures:check` passes locally and in CI. Every file in `valid/` passes, and every file in `invalid/` fails for its recorded reason.
