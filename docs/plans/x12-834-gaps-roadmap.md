# Plan: roadmap for the 834 gaps that wait on no one

Written 2026-12-18. Collects, in one place, the open gaps in the RFC follow-ups, the [cross-validation plan](x12-834-cross-validation.md) and the README's "What v1 doesn't read", keeps only the ones we can close ourselves, and splits them into small steps.

## How to use this plan

- Each step is one small commit or pull request that leaves `main` green.
- Once a step is merged, tick its box and add the date, as in `Done 2026-12-19: …`.
- Phases can run in any order unless a step says otherwise. Within a phase, go in order.
- A "faker, fixture, spec" step goes test-first, as the cross-validation plan describes: faker and fixture first (validated by pyx12, its `.expected.json` still showing the issue), then the spec entry, then the model field.
- A step that changes `x12-834` or `x12-core` adds its changeset in the same commit: a patch for newly accepted segments, a minor for new model fields. The private faker gets none.
- Every value is cited to a guide we have, by the citation forms `spec.test.ts` accepts. No value or fixture is taken from a guide's examples (see CLAUDE.md).

## Scope

**In scope:** gaps whose answer is in a guide we already have, or is an engineering choice that's ours to make.

**Out of scope**, because each waits on someone outside the repo:

- Every question in [Ask subject-matter experts](../ASK-SUBJECT-MATTER-EXPERTS.md), and the scenarios its last section says they block (household termination, aging out, end of employment, death with survivors, COBRA event, HCA reinstatement, audit with terminated members).
- `hcaMedicaid` (Milestone 4), and so loops 2100F and 2100G, which only the WA Medicaid guide shows: waits on Q14. WAHBE doesn't use 2100G (WAHBE-2025 p.23).
- `hcaSebb` (Milestone 3): waits on an HCA spec that shows how SEBB differs.
- Moving citations off HCA v4.12: waits on a final v4.x.
- Buying the TR3, and what only it would bring: BGN08 `RX`, BGN01 `15`, RD8 rows in the catalog, loops 2100E and 2100H, the every-loop file.
- EC in 2100A and IDC in 2300: no guide we have sends them.
- Parser follow-ups whose trigger is a user or sender we don't have: `00401`, other guide versions, 999/TA1, warnings, wider code lists, `delimiter-in-data`.

## Steps

### A. Housekeeping

- [x] **1. Commit the subject-matter-expert list.** `docs/ASK-SUBJECT-MATTER-EXPERTS.md` and its `CLAUDE.md` link, both uncommitted on `docs/x12-834-cross-validation-plan`. Delete `bash.exe.stackdump` rather than committing it. Done 2026-12-18: `2c3b5e4`; the stackdump deleted.
- [x] **2. Refresh the cross-validation plan.** The status line says no step has started, but sections B, C, D and G are built (`git log`). Mark each step done with its date, and say which of E and F are left. Done 2026-12-18: A to E and G are done; F's two steps are this roadmap's steps 7 and 8.
- [x] **3. Refresh RFC 00001's follow-ups.** The `wahbe` row says no profile is planned, but `wahbe` exists. The Apex row says a generic `employer` profile and `TR3 (inferred)` citations, but `apexGroup` exists and cites `APEX-1.1`. Loops 2310 and 2320 are produced now. Rewrite both rows to name what's left: WAHBE's `025` and 2100G, Apex's 2100D. Done 2026-12-18: both rows point here, and the Coverage section's list of what no profile produces drops 2310 and 2320.
- [x] **4. Refresh RFC 00002.** Decision 14.1 says the faker writes no phone or email, but `wahbe` writes PER. The reinstate row's trigger, a `wahbe` profile, is met: point it at phase D. Decision 3's authority table still lists a generic `employer` profile with Apex "for ideas, not as rules": make it `apexGroup`, cited `APEX-1.1`. Done 2026-12-18: the table also gains `ihcp` and `bciGroup`, decision 6 names the profiles built since, and the reinstate row points at phase D, with Q9 for HCA.

### B. Finish the cross-validation

- [x] **5. Count Apex as guide-backed.** `spec.test.ts` accepts `APEX-1.1 p.N` as a citation, but the pyx12-only count leaves it out of its pattern. Add it, as `e374b83` did for IEHP, and a dated note. The count shouldn't change today: the test guards later Apex-only citations. Done 2026-12-18: the count stays at 13, since all six Apex citations also cite IHCP.
- [x] **6. Re-cite what's left.** Walk the 13 entries the count lists and cite each one a guide we have shows (2330's N3, N4 and PER, for a start). One commit per loop; each lowers the expected count, with a dated note. Done 2026-12-18: `4daafb0` cites 2100D and its NM1 to Apex (p.11), making the count 11. No guide we have shows the rest: 2100E and 2100H (TR3 only), or 2330's N3, N4 and PER. 2100F and 2100G are only in the WA Medicaid guide, which the spec won't cite before `hcaMedicaid`.
- [x] **7. Re-run the WAHBE check** (cross-validation step 18), locally and outside the repo. Expect only the guide's own envelope mistakes and the ISA length issue the extraction causes. Record the result in the cross-validation plan. Done 2026-12-18: as expected, nothing in the spec; the result is in cross-validation step 18.
- [x] **8. Check against the WA Medicaid guide** (cross-validation step 19), by its tables only. This checks our spec, so it doesn't need Q14. Record what agrees and disagrees in the cross-validation plan. A disagreement that's a bug gets its own step there; 2100F stays out of scope. Done 2026-12-18: no spec bug; the result is in cross-validation step 19.

### C. Map the loop-tree-only data into the model (cross-validation G3)

Each step adds one model field, its TSDoc and glossary name, codes as sent, and the truth adapter comparison where the faker's truth has the value. The `.expected.json` snapshots that change are reviewed by hand. One minor changeset covers the phase; each step adds a line to it.

- [x] **9. 2100A PER:** the member's contacts (phone, email), from the `wahbe` fixture. Done 2026-12-18: `Member.contact`, each PER03–PER08 pair as `{ type, number }`; the phase's changeset is `834-loop-tree-data.md`.
- [x] **10. 2100A ICM:** the member's income, from the `ihcp` fixture. Done 2026-12-18: `Member.income`, ICM01–ICM05; the fixture compares ICM01 and ICM02, the only ones the faker writes.
- [x] **11. 2100A AMT:** the member's amounts, by qualifier. Done 2026-12-18: `Member.amounts`, AMT01 and AMT02 as `{ qualifier, amount }` in file order; step 14 reuses the `Amount` type.
- [x] **12. 2100A HLH:** the member's health information. Done 2026-12-18: `Member.health`, HLH01–HLH03; the fixture compares HLH01, the only one the faker writes.
- [x] **13. 2100A LUI:** the member's languages. Done 2026-12-18: `Member.languages`, LUI01–LUI04, each optional, since the guide allows a description in place of a code; the fixture compares LUI02 and LUI04, the faker's `code` and `use`.
- [x] **14. 2300 AMT:** each coverage's amounts. Done 2026-12-18: `Coverage.amounts`, with step 11's `Amount` type.
- [x] **15. 2310 PER and PLA:** each provider's contacts and change reason. Done 2026-12-18: `CoverageProvider.contact`, both PERs' pairs in file order, and `CoverageProvider.change`, PLA03 and PLA05; the spec now checks PLA03 is a real date. The faker writes neither, so parse tests are the evidence.
- [x] **16. 2320 REF and COB04:** the other insurance's references and service types. Done 2026-12-18: `OtherInsurance.serviceTypes`, COB04 split on ISA11, which the parser now keeps beside ISA16, and `OtherInsurance.references`, REF01 and REF02. The faker writes neither, so parse tests are the evidence.
- [x] **17. 2330 PER:** the other carrier's contacts. Done 2026-12-18: `OtherInsurer.contact`, PER03 and PER04; the README's "Some member and coverage data" now names only EC and IDC. The faker doesn't write it, so a parse test is the evidence.
- [x] **18. 2000 REF\*17 and the N406 county code,** which the cross-validation check found the model drops. Done 2026-12-18: `Member.references`, every loop 2000 REF but 0F, 1L and F6, with step 16's `ReferenceId` type, and `Address.location`, N405 and N406; the README's "Some member and coverage data" now names only the step 18a dates, EC and IDC. No profile sends either, so parse tests are the evidence.
- [x] **18a. 2000 and 2300 dates:** DTP\*303, the maintenance effective date, in both loops, and in 2000 DTP\*473 and \*474, the Medicaid begin and end dates, which the WA Medicaid check found the model drops (cross-validation step 19). HCA's files send 303 too. The spec already reads all three, since neither DTP limits its qualifiers. No profile sends them, so a parse test is the evidence. Numbered 18a so later step numbers don't change. Done 2026-12-18: `Member.maintenanceEffectiveDate`, `medicaidStart` and `medicaidEnd`, and `Coverage.maintenanceEffectiveDate`, which takes an `RD8` period like the other 2300 dates; the README's "Some member and coverage data" now names only EC and IDC.
- [x] **19. Docs:** check `x12-834`'s README against the model: the model section names every field phase C added, and "What v1 doesn't read" lists only what's still unmapped. Steps 9–17 already shortened "Some member and coverage data" to EC and IDC as they went. Done 2026-12-18, before 18 and 18a: the model section was complete; "What v1 doesn't read" now lists their data (REF\*17 in 2000, N405–N406, DTP\*303, \*473 and \*474) as kept in the loop tree but unmapped, so each of those steps removes its own entry.

### D. Reinstatement from WAHBE

- [x] **20. Faker:** INS03 `025` allowed for the `wahbe` sender (WAHBE-2025 §5.4, by page), with its maintenance reason and dates from the same section, and a `wahbe-reinstate-subscriber` scenario and fixture, validated by pyx12. The parser already knows `025`, so the fixture should parse with no issues; if it doesn't, the fix is part of this step. Done 2026-12-19: the rule `reinstatement-codes` (`wahbe` only, WAHBE-2025 pp.21, 43) checks INS04 `EC`, HD01 `025` and no DTP\*349, and `no-reinstatement` refuses `025` from `hcaPebb` (HCA-4.12 #70). The `wahbe-reinstate-subscriber` fixture passes pyx12 and parses with no issues. Left out, as in `wahbe-add-subscriber`: the guide's loop 2700 (`SOURCE APPLICATION`, `REF*ZZ*DATAFIX` and the premium amounts) and DTP\*382, \*356 and \*357, which the faker doesn't write.
- [x] **21. Docs:** RFC 00002's reinstate row and its side decision in decision 8 done for `wahbe`; Q9 stays open for HCA. Done 2026-12-19: the follow-up row now covers HCA alone, triggered by Q9; RFC 00001's Coverage counts `025` as produced and its WAHBE follow-up row is gone, its 2100G note moved to the WA Medicaid row; Q9 now asks only about HCA and WA Medicaid.

### E. Loop 2100D

The loop is read in full in place of its opener, as 2310 was. It needs the RFC 00003 follow-up row narrowed and the README's "Some loops" line shortened when it's done.

- [x] ~~**22. 2100G faker:** the responsible person (`NM1*QD` and the other qualifiers WAHBE uses), from WAHBE's tables, in the `wahbe` scenario or a new one, validated by pyx12. The expected output still shows `unsupported-loop`.~~ Dropped 2026-12-18: WAHBE doesn't use 2100G (WAHBE-2025 p.23, and p.21 of the 2021 guide); only the WA Medicaid guide does, so it waits with 2100F on `hcaMedicaid`.
- [x] ~~**23. 2100G spec,** cited to `WAHBE-2025`. The fixture parses with no issues.~~ Dropped, as step 22.
- [x] ~~**24. 2100G model field** and its changeset line.~~ Dropped, as step 22.
- [x] **25. 2100D faker:** the member's employer (`NM1*36`), from Apex's tables, in the `apexGroup` scenario, validated by pyx12. Done 2026-12-19: `Member.employer`, NM103 and a PER\*EP phone (APEX-1.1 p.11), subscribers only; `apex-add-subscriber` sends the group's placeholder name and a 555-01xx phone, and passes pyx12. It parses with one `unsupported-loop` issue for 2100D, listed in `fixtures.test.ts` until step 26. RFC 00001's Coverage counts 2100D as produced, and its Apex follow-up row is gone.
- [x] **26. 2100D spec,** cited to `APEX-1.1`. Done 2026-12-19: the spec reads up to three 2100D loops into the loop tree, NM1\*36 and PER cited to Apex (p.11), N3 and N4 to pyx12 alone, so the pyx12-only count rises from 11 to 13. The apex fixture parses with no issues, so `fixtures.test.ts`'s not-yet-read list is gone; an in-memory test sends all four segments and a second employer. RFC 00003's unread list and follow-up row, the README and the pending patch changeset now name 2100E–H only. The model doesn't map 2100D yet; that is step 27.
- [x] **27. 2100D model field** and its changeset line. Done 2026-12-19: `Member.employers`, up to three, each a `MemberEmployer` with NM102–NM109, PER02 as `contactName`, the PER's pairs as `contact` and N3 and N4 as `address`. The fixture test now compares the apex fixture's employer, its name and phone, with the faker's truth; a parse test covers the rest. The README's "Some member and coverage data" again names only EC and IDC.

### F. Streaming API (RFC 00003, decision 7)

Its trigger, the thin slice, is met. Decision 7 leaves the design open, so it starts with an RFC; the steps after it are a sketch until that RFC is accepted.

- [x] **28. RFC 00004, streaming parser.** Decide the input (`ReadableStream` or `AsyncIterable<string>`), the output (the header once, then one member at a time), and how issues found at SE, GE and IEA reach a caller who has already received the members. Include the faker's streaming output (RFC 00002, decision 11). Done 2026-12-19: [RFC 00004](../rfc/00004-x12-834-streaming-parser.md) proposes `tryParseStream`, taking an `AsyncIterable<string>` or an `Iterable<string>`, yielding `transaction-set`, `member` and `issue` items in file order, with the SE, GE, IEA and `truncated` issues after the members they cover and the stream's end as the verdict. It proposes one push-based core for `tryParse` and the stream, and the faker's `serializeChunks`. RFC 00003's streaming rows point at it. Accepted as written the same day.
- [x] **29. Plan:** split the accepted RFC into steps in its own plan, and point RFC 00003's streaming rows at it. Done 2026-12-19: the [streaming plan](x12-834-streaming.md) has 12 steps in four phases: the shared core in `x12-core`, the stream, the faker's chunks and the large file, then the docs. Its gaps S1–S4 settle the shapes of `SegmentReader`, `EnvelopeMatcher` and `LoopMatcher.takeClosed`, and when the changeset ships; S5, the stream's time budget, waits on a measurement. RFC 00004 is ACCEPTED, and RFC 00003's streaming rows point at the RFC and the plan.
- [ ] **30. First step of that plan:** its step 1, `x12-core`'s push-based `SegmentReader` with `readSegments` rebuilt on it, and the chunk-boundary guard run on both. RFC 00004, decision 5, chose one push-based core over an async twin of the generator.

## Checks for every step

- `pnpm lint && pnpm typecheck && pnpm build && pnpm test` pass.
- `pnpm fixtures` leaves `fixtures/` and the generated docs unchanged after commit (drift check).
- `pnpm fixtures:check` passes, and the many-seed check passes for seeds 1–500.
- No fixture or value from an outside source's examples enters the repo.
