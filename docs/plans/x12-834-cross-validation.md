# Plan: cross-validate the `@edigami/x12-834` spec against other companion guides

Written 2026-12-17, updated the same day with three more guides. **Preliminary:** the gaps below are open, and no step has started.

The spec in `packages/x12-834/src/spec.ts` rests on two sources: the HCA PEBB/SEBB companion guide v4.12, and pyx12's `834.5010.X220.A1.xml` map for structure. This plan checks it against independent guides and fixes what the checks found. The guides are listed in [the comparison](../external-sources/834-guide-comparison.md):

- **WAHBE 2025** ([`2024-04-wahbe-834-companion-guide-py2025.pdf`](../external-sources/2024-04-wahbe-834-companion-guide-py2025.pdf)): an exchange. It has full element tables and 10 examples, so it's the main check.
- **Indiana IHCP v6.8** ([`2026-10-in-ihcp-834-companion-guide.pdf`](../external-sources/2026-10-in-ihcp-834-companion-guide.pdf)): a state Medicaid agency.
- **IEHP Covered California v1.0** ([`2026-01-ca-iehp-covered-california-834-companion-guide.pdf`](../external-sources/2026-01-ca-iehp-covered-california-834-companion-guide.pdf)): an exchange.
- **Blue Cross of Idaho v1.3** ([`2016-01-id-bcidaho-834-companion-guide.pdf`](../external-sources/2016-01-id-bcidaho-834-companion-guide.pdf)): a payer receiving files from employers.

The last three give instructions only where they add something. They can show that a segment is used, but not that one is absent.

## What the checks found

The WAHBE check compared the spec with the guide's element tables (§4–7), and ran the parser on the guide's 10 example transactions, locally and outside the repo. The other three guides have no usable examples, so they were checked against their tables only. Nothing derived from any guide's examples is committed (see CLAUDE.md).

- **Disagrees, a bug: loop 2100A is missing segments.** The spec has only NM1, N3, N4 and DMG. Each of these segments is sent by at least one guide, but we report it as `unknown-segment`, and `parse` throws on files that are valid under the TR3:
  - PER: WAHBE, Indiana (p. 17) and Idaho (p. 13).
  - HLH: WAHBE.
  - LUI: WAHBE, Indiana (p. 19) and IEHP.
  - ICM and AMT: Indiana (p. 18).
- **Disagrees, a bug: loop 2300 has no AMT.** Indiana (p. 37) and Idaho (p. 18) both send it. The pyx12 map orders 2300 as HD, DTP, AMT, REF, IDC, so IDC is missing too, but no guide shows IDC.
- **Disagrees, by design: loop 1000C is read as an opener only** (RFC 00003, decision 6).
  - WAHBE sends `N1*BO` twice in every example. Idaho accepts `BO` or `TV`, with N103 `94`, `FI` or `XV` (p. 9).
  - Idaho also accepts 1100C ACT, which sits inside 1000C.
  - So v1 reads no WAHBE file without an `unsupported-loop` issue.
- **Disagrees, by design: loops 2310 and 2320/2330 are read as openers only** (decision 6).
  - Indiana sends 2310 (each member's primary medical provider, p. 38) and 2320/2330 (other insurance, p. 39).
  - Idaho accepts all of 2310, including PER and PLA (pp. 19–21).
- **Agrees:** header BGN08, REF\*38, DTP (`007`, `303`, `382`) and QTY (`TO`, `DT`); 1000A and 1000B; the INS03 and HD03 codes WAHBE sends; the REF and DTP qualifiers in 2000 and 2300 (IEHP adds `DTP*343`); 2100B after `NM1*74`; 2100C; 2200; and the LS, LX, `N1*75`, REF, `DTP*007`, LE structure, which IEHP also uses.
- **WAHBE confirms five pyx12-only entries:** the header DTP, the header QTY, the 2100A NM1 qualifiers, the 2100A DMG and the 1000C opener.
- **Not spec problems:**
  - WAHBE's own mistakes: control numbers and SE counts in its envelopes, and a `DTP*D8` typo in §7.3.
  - WAHBE's business rules: no INS08 on a dependent, and its own list of segment terminators.
  - Data the model drops: REF\*17 in 2000 and the N406 county code.
  - Idaho's loop 2500 (FSA), which isn't in 005010X220A1.

## Decisions and gaps

- **G1, citations:** RFC 00002 already allows `WAHBE-2025 p.N`. Open questions:
  - Should `spec.test.ts` accept that form?
  - Should it also accept `IHCP-6.8 p.N`, `IEHP-2026 p.N` and `BCI-1.3 p.N`?
  - Should an entry cited to both pyx12 and a guide stop counting as pyx12-only? That count sets when the TR3 must be bought (RFC 00003, decision 4).

  Proposed: yes to all three, so the count drops from 23 to about 18. Cite Indiana by the page in its footer, not its "Page #" column, which is the TR3 page.
- **G2, the rest of 2100A:** Indiana shows ICM and AMT, so they join PER, HLH and LUI. Only EC is left, and no guide shows it. Proposed: add the five segments now, and list EC as a follow-up.
- **G3, the model:** should the new segments reach the typed model, or only be allowed in the loop tree? Proposed: only allowed for now. Mapping them (and REF\*17 and N406) is a separate change.
- **G4, release:** allowing segments the file may validly send fixes false issues. Proposed: a patch changeset for `x12-834`. Reading 1000C, 2310 or 2320 in full adds model fields: a minor changeset.
- **G5, re-running the check:** the WAHBE examples can't be committed. Open: commit a script that reads the gitignored PDF at run time and prints the parser's issues, or keep the check manual, as described in this plan. Proposed: manual, out of CI.
- **G6, 2310 and 2320/2330:** decision 6 reads only the loops the fixtures use. Indiana, Idaho and Apex all use these loops. Open: read them in v1, or keep them as openers? Proposed: plan it as its own change (section G), after B to D, with an amendment to decision 6.

## Steps

Every step below is one segment, one loop or one rule change, and gets its own commit. A "faker, fixture, spec" step goes test-first, as RFC 00002 describes:

1. The faker writes the scenario. Following RFC 00002, decision 4, the faker never reads the pyx12 map.
2. pyx12 validates the fixture in `fixtures-check`, and its `.expected.json` is reviewed by hand.
3. The spec entry follows, taking the segment's place and repeat count from the map and citing both the map and the guides.
4. The step is done when the fixture parses with no issues.

### A. Groundwork

0. **Docs:** add a row for this plan to RFC 00003's Follow-ups. The plan and the comparison doc's new rows are already committed on `docs/x12-834-cross-validation-plan`.

### B. The missing segments in loop 2100A

In the pyx12 map's order: NM1, PER, N3, N4, DMG, (EC), ICM, AMT, HLH, LUI. Step 1 writes the scenario and fixture, and steps 2 to 5 each add one segment to them.

1. **PER** (phone and email): WAHBE pp. 33–35, Indiana p. 17, Idaho p. 13. The faker's only sender, `hcaPebb`, doesn't send PER, and RFC 00002, decision 3 takes each sender's rules from its own guide, so PER comes from a new `wahbe` sender:
   - 1a. A thin `wahbe` sender profile, cited to WAHBE 2025, with no receivers yet.
   - 1b. One `wahbe` receiver, with a line of business and a placeholder plan.
   - 1c. PER in the faker's model and renderer, and a `wahbe` scenario and fixture, validated by pyx12. The expected output still shows `unknown-segment`.
   - 1d. The 2100A PER spec entry. The fixture parses with no issues.
2. **ICM:** Indiana p. 18. No sender the faker has sends ICM, so it comes from a new `ihcp` sender, cited as `IHCP-6.8 p.N` by the footer page:
   - 2a. A thin `ihcp` sender profile, with no receivers yet.
   - 2b. One `ihcp` receiver, a placeholder managed care entity, with a line of business and a placeholder plan.
   - 2c. ICM in the faker's model and renderer, and an `ihcp` scenario and fixture, validated by pyx12. The expected output still shows `unknown-segment`.
   - 2d. The 2100A ICM spec entry. The fixture parses with no issues.
3. **AMT:** Indiana p. 18.
4. **HLH:** WAHBE.
5. **LUI:** WAHBE, Indiana p. 19, IEHP.
6. **Release:** a patch changeset (G4), and a README line, if "What it reads" needs one. Add EC to the follow-ups.

### C. AMT in loop 2300

7. **AMT\*FK** (faker, fixture, spec): Indiana p. 37, Idaho p. 18. Placed between DTP and REF, as the pyx12 map has it. Add it to the patch changeset, and IDC to the follow-ups.

### D. Read loop 1000C in full

8. **Faker and fixture:** a broker agency and a broker person (`N1*BO`; N103 `FI` or `94`), citing WAHBE pp. 30–31 and Idaho p. 9. The fixture's `.expected.json` still shows today's `unsupported-loop`.
9. **Spec:** a full 1000C entry instead of the opener only, in the loop tree only. The fixture now parses with no issues.
10. **1100C ACT:** nested inside 1000C, citing Idaho p. 9. Of the guides, only Idaho has ACT, so it comes from a new `bciGroup` sender, cited as `BCI-1.3 p.N` by the footer page:
    - 10a. A thin `bciGroup` sender profile, an employer group, and one `bci` receiver, Blue Cross of Idaho, with a line of business and a placeholder plan.
    - 10b. ACT in the faker's model and renderer, and a `bciGroup` scenario and fixture with a TPA or broker, validated by pyx12. The expected output still shows the `unsupported-loop` for 1100C.
    - 10c. The 1100C spec entry. The fixture parses with no issues.
11. **Model:** a `brokers` field, mapped from 1000C and 1100C, and a minor changeset.
12. **Docs:** remove 1000C from "What v1 doesn't read" and from RFC 00003's Follow-ups row.

### E. Citations (G1)

13. **Test, citation forms:** `spec.test.ts` accepts `WAHBE-2025`, `IHCP-6.8`, `IEHP-2026` and `BCI-1.3 p.N`. Cite Indiana by its footer page.
14. **Test, the count:** an entry cited to both pyx12 and a guide no longer counts as pyx12-only. Add a dated note like the ones already in `spec.test.ts`.
15. **Re-cite** the header, 1000A and 1000B entries.
16. **Re-cite** loops 2000 and 2100A to 2100C.
17. **Re-cite** loops 2200, 2300 and 2700/2750. The count should end at about 18.

### F. Verify

18. **Re-run the check:** run the parser on the WAHBE examples again, locally. Expect only the guide's envelope mistakes and the ISA length issue the extraction causes. Expect nothing in 2100A or 1000C.
19. **Next guide:** repeat the check with the WA Medicaid guide. It's independent of WAHBE but not of HCA: it's HCA's own guide for its Medicaid system, ProviderOne, written by Acentra Health, a different program and system from PEBB/SEBB.

### G. Later, its own change (G6)

20. **RFC:** amend RFC 00003, decision 6, to read 2310 and 2320/2330 in v1.
21. **2310** (faker, fixture, spec), in the loop tree only: Indiana p. 38, Idaho pp. 19–21.
    - 21a. LX and NM1*P3 in the faker's model and renderer, added to the `ihcp` scenario and fixture, validated by pyx12. The expected output still shows the `unsupported-loop` for 2310.
    - 21b. The 2310 spec entries. The fixture parses with no issues.
22. **2310 model field.**
23. **2320/2330** (faker, fixture, spec), in the loop tree only: Indiana p. 39, Apex. Indiana sends 2320 only to Hoosier Healthwise, Hoosier Care Connect and PathWays, not in HIP 834s, and gives no element values. Apex gives COB02, `DTP*344`/`345` and the 2330 NM1 (p. 12), so the data comes from a new `apexGroup` sender, cited as `APEX-1.1 p.N` by the PDF page (its footers have no numbers):
    - 23a. A thin `apexGroup` sender profile, an employer group, and one `apex` receiver, Apex Health Solutions, with a line of business and a placeholder plan.
    - 23b. COB, DTP and the 2330 NM1 in the faker's model and renderer, and an `apexGroup` scenario and fixture whose member has other insurance, validated by pyx12. The expected output still shows the `unsupported-loop` for 2320.
    - 23c. The 2320/2330 spec entries. The fixture parses with no issues.
24. **2320/2330 model field,** and a minor changeset.

WA Medicaid (step 19) sends 2310 and 2330 too (p. 23), and also 2100F, a newborn's mother, and 2100G, the head of household (p. 20). This plan doesn't read 2100F or 2100G: they stay unread with the rest of 2100D–H, under that row in RFC 00003's follow-ups, and would each need their own faker, spec and model steps like 2310's.
