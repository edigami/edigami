# Plan: all HCA employer carriers in `@edigami/x12-834-faker`

Written 2026-12-10. Turns milestone 2 of [RFC 00002](../rfc/00002-x12-834-faker.md) (decision 7: all HCA employer carriers, plus Medicare retirees) into small steps. It also covers the follow-ups in both RFCs that the `hcaPebb` sender can cite: the wide scenario set (RFC 00002, decision 8), the rest of the 834 catalog and the invalid catalog ([RFC 00001](../rfc/00001-fixtures-as-test-data-source.md)). It continues the [thin-slice plan](x12-834-faker-thin-slice.md), which is done.

## How to use this plan

- Each step is one small pull request that leaves `main` green.
- Once a step is merged, tick its box and add the date, as in `Done 2026-12-11: …`.
- A step that adds a model feature also adds, in the same pull request, its business rules with citations, its TSDoc, its docs (RFC 00002, decision 13) and, for an invalid kind, its pyx12 mapping in `scripts/fixtures-check/check.py`.
- Code that a step adds or changes reads and writes files with `node:fs/promises` (`readFile`, `writeFile`, `mkdir`, `readdir`, `stat`, `access`), not the sync functions of `node:fs`. Use a sync function only where an async one can't work, and say why in a comment.
- **Ordering principle:** a new carrier gets a committed fixture of its own only when its files differ in more than its IDs, line of business and plans (G3 in the thin-slice plan, `combinations.ts`). So each group adds the model feature first, then the carrier that makes the feature show up.

## Scope

**In scope:** what the HCA PEBB/SEBB guide v4.12 defines, so every value can be cited to `HCA-4.12`:

- REF\*38 master policy number (DeltaCare, Uniform Dental Plan)
- loop 2100C mailing address
- loop 2200 disability (DSB, DTP\*360/361) and INS10
- INS06 Medicare plan code, REF\*F6 health insurance claim number, loop 2700 Medicare Part D
- INS12 death date
- member dates DTP\*286 retirement and DTP\*338 Medicare Part A/B, DTP\*300 signature date
- REF\*17 HSA/CDHP flag
- INS02 `10` foster child and `53` domestic partner
- eligibility types in REF\*1L, such as `C` COBRA and `R` retiree
- maintenance reasons `01` divorce, `02` birth, `03` death, `04` retire, `07` terminate, `09` COBRA, `21` disable, `22` plan change

**Out of scope:** RFC 00001 catalog rows that the HCA guide doesn't define: BGN08 `RX`, BGN01 `15`, RD8 dates (HCA uses only D8), loops 2100D–H, 2310 and 2320, reinstate (`025`), and member dates DTP\*356/357 (HCA-4.12 #110 lists them but notes they are commented out, so HCA doesn't send them). Item 14 of the [closing plan](making-plans-for-rfc-00001-and-00002.md) names the sender profile expected to bring each one.

**Receivers:** the rest of RFC 00002's list (`kpWa`, `kpNw`, `premera`, `willamette`, `davisVision`, `metLifeVision`), plus two the guide names that the list didn't: `udp` (Uniform Dental Plan, HD04 `1`) and `uhcMedicare` (UnitedHealthcare Medicare Advantage, HD04 `MB` and `MC`). Regence has no profile of its own: the guide's sample Regence file is addressed to UMP (`UNIFORM MEDICAL ALL PLANS`, UMP's tax ID and policy number), so what the guide sends to Regence goes to `ump` (step 18).

## Steps

### Before A. Groundwork

- [x] **0. Move file access to `node:fs/promises`.** Replace the sync `node:fs` calls in `packages/x12-834-faker/src/cli.ts`, `seeds-cli.ts`, the test files (`cross-checks`, `determinism`, `docs`, `fixtures`, `package`, `primer`) and `scripts/sync-jsr-versions.mjs` with their `node:fs/promises` versions. `existsSync` becomes `access` or `stat` with the error caught. Behavior and output don't change: the drift check and the byte-for-byte cross-checks show it.

### A. Carrier differences

- [x] **1. REF\*38 master policy number** (HCA-4.12 #43–45). The model gets an optional transaction-level policy number; `deltaCare` sets a placeholder. `deltaCare` files then differ from `ump` files beyond IDs, so the combination check commits them.
- [x] **2. `udp` receiver.** Uniform Dental Plan, dental only, HD04 `1`, with its own REF\*38.
- [x] **3. `willamette` receiver.** Willamette Dental, dental only, HD04 `3`.
- [x] **4. `davisVision` and `metLifeVision` receivers.** Vision only, HD04 `T1P` and `T3P`.
- [x] **5. `kpWa` and `kpNw` receivers.** Health, with their plan variants from the guide's PEBB Codes sheet (`C`, `CV`, `CHSA`, … and `D`, `DHSA`, …).
- [x] **6. More `ump` plans and the HSA flag.** UMP Classic, Select, CDHP and the accountable care plans, and REF\*17 with the HSA/CDHP flag (HCA-4.12 #206–210). The guide sends the flag on the subscriber's dental coverage, telling the dental carrier whether the family is in an HSA/CDHP health plan, so the scenario sets it.

### B. Wide scenario set

- [x] **7. Plan change.** One member's HD `024` for the old plan and HD `021` for the new one, reason `22`: several HD loops per member.
- [x] **8. Mailing address.** Loop 2100C (HCA-4.12 #167–178), sent when it differs from the residence.
- [x] **9. Domestic partner and foster child.** Additions with INS02 `53` and `10`.
- [x] **10. Divorce.** A spouse terminated with reason `01`.
- [x] **11. Death.** Reason `03` and INS12 death date.
- [x] **12. Disability.** Reason `21`, INS10, loop 2200 with DSB and DTP\*360/361.
- [x] **13. COBRA.** Reason `09` and eligibility type `C` in REF\*1L.
- [x] **14. Signature date.** DTP\*300 in loop 2300, for Kaiser WA and NW (HCA-4.12 #202). The loop 2000 dates DTP\*286 and 338 belong to retirees and move to step 15; DTP\*356/357 are out of scope.

### C. Medicare retirees

- [x] **15. Retirees.** Eligibility type `R`, reason `04`, INS06 Medicare plan code, REF\*F6, and the loop 2000 dates DTP\*286 retirement and DTP\*338 Medicare Part A/B (HCA-4.12 #110).
- [x] **16. `premera` receiver.** Medicare Supplement Plans F and G (HD04 `F`, `G`), Medicare-eligible retirees only.
- [x] **17. `uhcMedicare` receiver.** UnitedHealthcare Medicare Advantage (HD04 `MB`, `MC`).
- [x] **18. Medicare Part D.** Loop 2700 with the Part D indicator and date (HCA-4.12 #212–239).
- [x] **18a. REF\*38 for `ump`.** The guide sends a master policy number to Regence (HCA-4.12 #45), which is `ump` (step 18). Giving `ump` a placeholder `masterPolicyNumber` changes the bytes of every `ump` fixture.
- [x] **19. Everything at once.** One file with every loop and segment the HCA guide allows.

### D. Invalid catalog

- [x] **20. Count mismatches.** GE01 and IEA01 off by one.
- [ ] **21. Control-number mismatches.** ISA13/IEA02 and ST02/SE02.
- [ ] **22. Truncated file.** The last N bytes cut off.
- [ ] **23. Unknown segment and invalid code.** A segment the guide doesn't define; a code value outside its list.
- [ ] **24. UTF-8 BOM.** First check whether pyx12 rejects a BOM. If it does, add the invalid fixture. If it doesn't, propose whether a BOM is valid layout, as CRLF is (RFC 00001), before writing anything.

## Checks for every step

- `pnpm lint && pnpm typecheck && pnpm build && pnpm test` pass.
- `pnpm fixtures` leaves `fixtures/`, `docs/x12-834-faker/reference/` and `docs/x12/834-primer.md` unchanged after commit (drift check).
- `pnpm fixtures:check` passes: every file in `valid/` passes pyx12, and every file in `invalid/` fails for its recorded reason.
- The many-seed check (`pnpm fixtures:seeds` then `pnpm fixtures:check --quiet`) passes for seeds 1–500.
- Hand-written cross-check fixtures still match byte for byte.
