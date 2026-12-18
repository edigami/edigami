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
- **G6, 2310 and 2320/2330:** decision 6 reads only the loops the fixtures use. Indiana, Idaho and Apex all use these loops. Open: read them in v1, or keep them as openers? Proposed: plan it as its own change (step 11), after B to D, with an amendment to decision 6.

## Steps

### A. Groundwork

0. **Docs:** commit this plan and the comparison doc's new rows, and add a row for the plan to RFC 00003's Follow-ups.

### B. The missing segments in loop 2100A

1. **Faker:** a scenario whose members have PER (phone and email), HLH, LUI, ICM and AMT, citing WAHBE pp. 33–35 and Indiana pp. 17–19. Following RFC 00002, decision 4, the faker never reads the pyx12 map.
2. **Fixture:** written by the faker, validated by pyx12 in `fixtures-check`, with its `.expected.json` reviewed by hand.
3. **Spec:** add the five segments to 2100A in the pyx12 map's order: NM1, PER, N3, N4, DMG, (EC), ICM, AMT, HLH, LUI. Take each segment's place and repeat count from the map, and cite both the map and the guides. Test-first: the new fixture parses with no issues.
4. **Changeset (G4),** and a README line, if "What it reads" needs one.

### C. AMT in loop 2300

5. **Faker, fixture and spec:** a coverage with `AMT*FK` (Indiana p. 37; Idaho p. 18), placed between DTP and REF as the pyx12 map has it. Add IDC to the follow-ups, not the spec.

### D. Read loop 1000C in full

6. **Faker scenario and fixture** with a broker agency and a broker person (`N1*BO`; N103 `FI` or `94`), citing WAHBE pp. 30–31 and Idaho p. 9. Include one 1100C ACT.
7. **Spec and model:**
   - Write a full 1000C entry, with 1100C inside it, instead of the opener only.
   - Add a `brokers` field to the model.
   - Remove 1000C from "What v1 doesn't read" and from RFC 00003's Follow-ups row.

### E. Citations (G1)

8. **Citations:** add guide page citations to the entries the guides confirm. Update the citation test and the pyx12-only count, with a dated note like the ones already in `spec.test.ts`.

### F. Verify

9. **Re-run the check:** run the parser on the WAHBE examples again, locally. Expect only the guide's envelope mistakes and the ISA length issue the extraction causes. Expect nothing in 2100A or 1000C.
10. **Next guide:** repeat the check with the WA Medicaid guide, which is independent of HCA and WAHBE.

### G. Later, its own change (G6)

11. **2310 and 2320/2330:** amend decision 6, then follow the same faker, fixture and spec path:
    - For 2310: Indiana p. 38 and Idaho pp. 19–21.
    - For 2320/2330: Indiana p. 39 and Apex.
