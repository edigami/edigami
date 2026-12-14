# Plan: closing RFC 00001 and RFC 00002

Written 2026-12-10. The thin slice of [RFC 00002](../rfc/00002-x12-834-faker.md) is done (every box in section 15 is ticked), and [RFC 00001](../rfc/00001-fixtures-as-test-data-source.md) is largely built on it. Both RFCs are still drafts. This plan lists the small steps that close the gaps a review found before either RFC can leave draft.

## How to use this plan

- Work through the items in order. Each one is a single small pull request that leaves `main` green.
- The items fall into four groups: decide what "done" means, settle the open questions, make text and code agree, then the smaller items.
- Once an item is merged, tick its box and add the date, as in `Done 2026-12-11: …`.
- Recommended direction (item 2): **accept** both RFCs once their design is settled, and move the remaining delivery work into plans and issues. An RFC then doesn't stay open until the parser exists.

## A. Decide what "done" means

- [x] **1. RFC status lifecycle.** Done 2026-12-10: `docs/rfc/README.md` defines `DRAFT`, `ACCEPTED`, `DONE`, `SUPERSEDED` and `REJECTED` and what moves an RFC between them; `CLAUDE.md` links it; RFC 00001 now says `DRAFT` too. Write down the states an RFC can be in and what moves it from one to the next. One option: `DRAFT` → `ACCEPTED` (design settled, binding) → `DONE` (everything it promises is delivered), plus `SUPERSEDED`. Put it in a new `docs/rfc/README.md`, link it from `CLAUDE.md` or `docs/STYLE.md`, and make both RFC headers use the same vocabulary: RFC 00001 says `PROPOSAL`, RFC 00002 says `DRAFT`.
- [x] **2. Split design from delivery.** Done 2026-12-10: both RFCs have a **Follow-ups** table (follow-up, trigger, where it's tracked); RFC 00001's "Order" steps 3–4 point to it. RFC 00002's open dependencies (item 6) and parser-dependent items (item 19) stay separate. Decide whether an RFC can be accepted while delivery is still underway. If it can, give each RFC a **Follow-ups** section (or a link to a delivery plan) that holds the roadmap, so the decisions read as settled:
  - RFC 00001: the rest of the ~50-file catalog (25 exist: 12 valid 834, 10 valid envelope, 3 invalid), "Order" steps 3–4, `.expected.json` snapshots and large files.
  - RFC 00002: decision 7 milestones 2–4 (all HCA carriers plus `premera`/Medicare, `hcaSebb`, `hcaMedicaid`), and the wide scenario set from decision 8.
- [x] **3. Delivery plan for what comes next.** Done 2026-12-10: [HCA employer carriers plan](x12-834-faker-hca-employer-carriers.md), 24 steps in four groups; adds receivers `udp` and `uhcMedicare` to RFC 00002 decision 6. A new plan in `docs/plans/` for RFC 00002 milestone 2 and the matching part of RFC 00001's catalog, so the follow-ups from item 2 have a home.

## B. Settle the open questions

- [x] **4. How tests read fixtures (RFC 00001's open question).** Done 2026-12-13: `node:fs/promises` with a test-only `tsconfig.test.json` (`"types": ["node"]`, `src/**/*.test.ts` only); `tsconfig.json` leaves tests out; `typecheck` runs both. Recorded in RFC 00001, Repo changes item 2; open question removed. Choose between `import.meta.glob(…, { query: '?raw', eager: true })` with `vite/client` types and `node:fs` with `@types/node`. Then choose where the types come from: a test-only tsconfig or a `/// <reference types="…" />` line per file. Record the decision in RFC 00001 and remove the open question. The faker isn't affected (it uses `types: ["node"]` for the whole package, being private and Node-only), but `x12-core` and `x12-834` tests need this decided before they read fixtures.
- [x] **5. Prove the decision from item 4.** One `x12-core` test that reads a fixture from `fixtures/x12/envelope/valid/` the chosen way. `pnpm typecheck` has to pass, and a Node.js API used in a non-test file has to fail typecheck. Done 2026-12-13: `packages/x12-core/src/fixtures.test.ts` reads `one-set-one-line` and checks it against its `.truth.json`; a `node:fs/promises` import in `envelopes.ts` failed typecheck with TS2591 (checked by hand, not committed).
- [x] **6. Open dependencies become tracked follow-ups.** Done 2026-12-13: RFC 00002's "Open dependencies" section is gone; its two items are Follow-ups rows (confirm Apple Health before Milestone 4; move citations off v4.12 when HCA publishes a final v4.x, linking the "support a newer guide" how-to). Move RFC 00002's "Open dependencies" (the HCA v4.12 guide is a draft; Apple Health is assumed to mean the ProviderOne Medicaid feed) into the follow-ups from item 2. Each gets an owner or a trigger, such as "when HCA publishes a final v4.x". They don't block acceptance.

## C. Make the text and the code agree

- [ ] **7. Name suffixes (decision 14.5).** Generate generational suffixes (`JR`, `SR`, `II`, `III`) in NM107 for some seeds, each on its own PRNG stream, and allow them as an override. Tests: suffixes show up across seeds, and pyx12 accepts them. RFC 00001's own example, `TESTALPHA O'TESTNAME-BRAVO JR`, can't be produced today.
- [ ] **8. Maximum-length names (decision 14.5).** Reach the NM103/NM104 maximum lengths for some seeds or by override, with the `TEST` marker kept. A test checks the maximum is reached and never exceeded.
- [ ] **9. Unicode→ASCII cases (decision 14.5).** Decide what this means for the faker: fold diacritics in input names (for example `TESTJOSÉ` → `TESTJOSE`) before rendering, with a test that every rendered byte is in the basic character set. Or drop the case from decision 14.5 if the faker never takes non-ASCII input.
- [ ] **10. Re-check the decision 14 checkbox.** Once items 7–9 are done, confirm that §15's "Synthetic identity rules (decision 14) hold" is really true. If any part of 14.5 was dropped, amend the RFC to say so.
- [ ] **11. Generated `reference/` pages (decision 13).** Decision 13 promises generated pages for rules, the scenario catalog and profiles; only `reference/rules.md` exists. Either generate `reference/scenarios.md` and `reference/profiles.md` (covered by the drift check), or amend decision 13 to name `SOURCES.md` as the catalog and drop or defer the profiles page.
- [ ] **12. The list of guessed situational rules.** RFC 00001 (Risks) and RFC 00002 (decision 3) say such a list is kept. In practice, the `(inferred)` rules in `reference/rules.md` are that list. Say so in both RFCs (or generate a separate section of the page), and give "buy the TR3 if it grows" a concrete threshold.
- [ ] **13. Record the many-seed cadence (decision 10B).** Replace "measure first" with what was decided: seeds 1–500 on every pull request (about 3–4 minutes, `ci.yml`), and 500 new seeds every night (`nightly.yml`).
- [ ] **14. Reinstate (`025`) and other out-of-reach coverage.** RFC 00001's Coverage section and catalog still list INS03 `025`, which RFC 00002 dropped for HCA. For each Coverage item no current profile can produce (`025`, BGN08 `RX`, loops 2100C–H, 2310, 2320, 2700), name the profile or source expected to bring it, or mark it as deferred.
- [ ] **15. Invalid catalog scope.** RFC 00001's Coverage and catalog list invalid cases that don't exist yet: wrong GE/IEA counts, ISA13/IEA02 and ST02/SE02 mismatches, truncated files, a UTF-8 BOM, an unknown loop, an invalid code. Mark which ones belong to the next delivery plan (item 3) so the RFC no longer reads as if they're already in scope.

## D. Smaller items

- [ ] **16. Node.js baseline.** The root `engines` says `node >=20`, but `pnpm fixtures` and `pnpm fixtures:seeds` rely on Node 22.18+ type stripping (CI uses Node 22). Either document Node 22.18 as a requirement for fixture tooling only (in `fixtures/README.md` and the faker's README), or add an early version check to `cli.ts` and `seeds-cli.ts` with a clear message. Leave the published packages' baseline as it is. Make RFC 00002 decision 12's mention of the "Node 20 baseline" match.
- [ ] **17. Thin-slice plan housekeeping.** In [the thin-slice plan](x12-834-faker-thin-slice.md), mark G5 (pyx12 message → `.error.json` kind) **Decided**: `REASONS` in `scripts/fixtures-check/check.py` implements it.
- [ ] **18. Markdown fix in RFC 00002 decision 3.** Add a blank line between the "Level 3 authority by sender profile" table and the bullet list after it, so the list doesn't render as part of the table.
- [ ] **19. Parser-dependent items into follow-ups.** Move `.expected.json` snapshots (RFC 00001, RFC 00002 decision 9), the faker as a `devDependency` of `x12-834` (decision 11) and streaming output into the follow-ups from item 2, each with "once the parser exists" as its trigger.
- [ ] **20. Change status.** With items 1–19 done, move both RFCs to the state item 1 defines for "design settled", and note the date in each header.
