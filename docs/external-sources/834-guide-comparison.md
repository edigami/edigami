# 834 companion guide comparison

Reviewed 2026-12-09. Purpose: pick the sources to rely on for the requirements of a script that generates test 834 files.

**Verdict:** build on the 2025 Washington Health Benefit Exchange guide ([`2024-04-wahbe-834-companion-guide-py2025.pdf`](2024-04-wahbe-834-companion-guide-py2025.pdf)). Add the Washington Medicaid guide ([`2026-10-wa-hca-medicaid-834-companion-guide.pdf`](2026-10-wa-hca-medicaid-834-companion-guide.pdf)) and the two employer-plan guides for variety. Drop the 2021 guide: it's an older edition of the 2025 one and contains nothing the newer one lacks.

## The sources

| File                                                                                                                                                                                               | What it is                                                               | Who sends to whom                          | Date                                        | Pages    | Download                                                                                                                                                                                                                                       |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------ | ------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`2024-04-wahbe-834-companion-guide-py2025.pdf`](2024-04-wahbe-834-companion-guide-py2025.pdf)                                                                                                     | WA Health Benefit Exchange (WAHBE), 2025 plan year                       | Exchange ↔ carrier (individual/ACA market) | last updated Apr 2024, PDF changed Nov 2024 | 99       | [wahealthplanfinder.org](https://wahealthplanfinder.org/content/dam/wahbe-assets/plan-certification-workgroup/834%20Companion%20Guide%202025.pdf)                                                                                              |
| [`2021-06-wahbe-834-companion-guide-py2021.pdf`](2021-06-wahbe-834-companion-guide-py2021.pdf)                                                                                                     | The same guide, 2021 edition                                             | same                                       | Jun 2021                                    | 79       | [wahbexchange.org](https://www.wahbexchange.org/content/dam/wahbe/2020/07/2021-834-Companion-Guide.pdf)                                                                                                                                        |
| [`2026-10-wa-hca-medicaid-834-companion-guide.pdf`](2026-10-wa-hca-medicaid-834-companion-guide.pdf)                                                                                               | WA Health Care Authority's Medicaid system (ProviderOne), revision 01-18 | State Medicaid → managed care plans        | Oct 2026                                    | 39       | [hca.wa.gov](https://www.hca.wa.gov/assets/billers-and-providers/834-CG.pdf)                                                                                                                                                                   |
| [`2024-02-apex-834-companion-guide.pdf`](2024-02-apex-834-companion-guide.pdf)                                                                                                                     | Apex Health Solutions, v1.1                                              | Employer → payer (group market)            | Feb 2024                                    | 18       | [apex-healthsolutions.com](https://www.apex-healthsolutions.com/-/media/project/summacare/website/document-library/apex/834-5010-companion-guide.pdf)                                                                                          |
| [`2016-01-wa-pebb-834-eligibility-file.pdf`](2016-01-wa-pebb-834-eligibility-file.pdf)                                                                                                             | WA public employees benefits board (PEBB), v2                            | State employer → carriers                  | Jan 2016                                    | 10       | [hca.wa.gov](https://www.hca.wa.gov/assets/program/App5Att8-Eligibility_File_Form_and_Enrollment.pdf)                                                                                                                                          |
| [`2026-95-wa-hca-834-Benefit-Enrollment-and-Maintenance-Companion-Guide-DRAFTofV4-PEBB-SEBB.xlsx`](2026-95-wa-hca-834-Benefit-Enrollment-and-Maintenance-Companion-Guide-DRAFTofV4-PEBB-SEBB.xlsx) | WA HCA PEBB and SEBB guide, draft of v4 (v4.12)                          | State employer → carriers                  | May 2026                                    | 7 sheets | not public                                                                                                                                                                                                                                     |
| [`2026-10-in-ihcp-834-companion-guide.pdf`](2026-10-in-ihcp-834-companion-guide.pdf)                                                                                                               | Indiana Health Coverage Programs (IHCP), v6.8                            | State Medicaid → managed care entities     | Oct 2026                                    | 77       | [in.gov](https://www.in.gov/medicaid/providers/files/834-mce-benefit-enrollment-and-maintenance-transaction.pdf)                                                                                                                               |
| [`2026-01-ca-iehp-covered-california-834-companion-guide.pdf`](2026-01-ca-iehp-covered-california-834-companion-guide.pdf)                                                                         | Inland Empire Health Plan (IEHP), Covered California, v1.0               | Exchange → carrier (individual/ACA market) | Jan 2026                                    | 19       | [providerservices.iehp.org](https://www.providerservices.iehp.org/content/dam/provider-services-rd/en/documents/providers/provider-manual/2026/edi-iehp-covered/06%20-%205010%20834%20Standard%20Covered%20California%20Companian%20Guide.pdf) |
| [`2016-01-id-bcidaho-834-companion-guide.pdf`](2016-01-id-bcidaho-834-companion-guide.pdf)                                                                                                         | Blue Cross of Idaho (BCI), v1.3                                          | Employer → payer (group market)            | Jan 2016                                    | 24       | [providers.bcidaho.com](https://providers.bcidaho.com/resources/pdfs/providers/edi-clearinghouse/834_Benefit_Enrollment_and_Maintenance_5010.pdf)                                                                                              |

None of these guides defines the whole 834. Each one describes how a single sender uses the X12 standard for the 834 (the "TR3", version 005010X220A1). The order of loops and segments, which elements are required, how often things can repeat, and the full code lists all come from the TR3. A companion guide adds one sender's rules on top of it.

## Criteria

1. **Completeness:** how many of the 834's loops, segments and elements it specifies.
2. **Freshness:** how recent it is and whether it's still maintained.
3. **Variability:** how many transaction types, code combinations and edge cases it covers.
4. **Precision:** whether it gives exact values, formats and lengths that translate straight into code.
5. **Business rules:** rules that link fields together (date logic, totals that must balance, counts, file structure). Without them, generated files are valid X12 but don't make business sense.
6. **Examples:** how many complete X12 samples it has, and how complete they are.
7. **Reliability:** whether it's internally consistent and free of mistakes.
8. **Ease of extraction:** how much work it takes to turn into requirements. Table layouts matter a lot here.

## Ratings (1–5)

|                 | Compl. | Fresh | Variab. | Precision | Rules | Examples | Reliab. | Extract | Total score | Average score (1–5) | Median score (1–5) |
| --------------- | ------ | ----- | ------- | --------- | ----- | -------- | ------- | ------- | ----------- | ------------------- | ------------------ |
| **WAHBE 2025**  | 4      | 4     | 4       | 5         | 5     | 4        | 3       | 2       | 31 / 40     | 3.88                | 4                  |
| WAHBE 2021      | 4      | 2     | 3       | 5         | 4     | 3        | 3       | 2       | 26 / 40     | 3.25                | 3                  |
| **WA Medicaid** | 2      | 5     | 5       | 3         | 4     | 1        | 3       | 1       | 24 / 40     | 3.00                | 3                  |
| Apex            | 2      | 4     | 2       | 3         | 3     | 3        | 2       | 3       | 22 / 40     | 2.75                | 3                  |
| PEBB            | 3      | 1     | 3       | 4         | 3     | 1        | 3       | 3       | 21 / 40     | 2.63                | 3                  |

### WAHBE 2025

Strengths:

- Specifies every element from the file header to the trailer.
- Covers seven transaction types: Add, Confirm, Change, Cancel, Term, Reinstate, and active and passive renewal.
- Has tables showing which maintenance type and reason codes go together for each type, plus matrices of date qualifiers and member IDs by type.
- Includes the premium balancing equation, the date-cutoff rule (enrollment by the 15th starts coverage next month), cost-sharing and plan ID variants, special enrollment reason codes, race and county code lists, and the rule of one household per transaction set.
- Has 10 example transactions.

Weaknesses:

- Covers the individual market only: no employer, COBRA, Medicare, primary care provider or coordination-of-benefits data.
- The examples have errors. In the Add example, `SE*66*0001` doesn't match `ST02=82ei19032`, `GE*1*387` doesn't match `GS06=3872`, and `LX*6` appears twice.
- The big tables come out jumbled when the text is extracted.
- This is the 2025 edition; a 2026 or 2027 edition probably exists.

### WAHBE 2021

Has nothing the 2025 edition doesn't. It's missing the state premium subsidy (Cascade Care Savings) fields and race/ethnicity, and has 5 examples instead of 10.

### WA Medicaid

Strengths:

- The newest file.
- Appendix A maps about 150 Medicaid transaction reasons to maintenance type and reason code pairs, which makes it the best source for variety.
- Has a table of which date qualifiers to use in audit files versus update files (303, 348, 349, 473, 474).
- Covers two loops the others barely use: 2100F (custodial parent) and 2100G (responsible person).

Weaknesses:

- Only lists where Medicaid differs from the standard.
- Has no examples.
- Packs a 50-character fixed-position layout into HD04, which only this sender uses.
- The appendix comes out scrambled as text, so it has to be read in the PDF itself.

### Apex

Strengths:

- The only guide that covers COBRA (INS07), Medicare (INS06), birth order for twins (INS17), the employer loop (2100D), the primary care provider loop (2310), and coordination of benefits (2320/2330).
- States retroactive limits and caps a transaction set at 10,000 members.

Weaknesses:

- Its 3 examples have no file envelopes, and they have mistakes. The change example uses audit code `030` while BGN08 says "change". Two examples reuse the same BGN02 reference. The federal tax ID is written `99-9999999`. The table writes qualifier `0F` as `OF`.

### PEBB

Strengths:

- A compact table that lists every field from the file header to the trailer.
- Explains how a monthly full "audit" file (codes `030`/`XN`, BGN08=4) differs from a daily "changes only" file.
- Covers disability (DSB), death date (INS12), and foster child and domestic partner relationships.

Weaknesses:

- Ten years old.
- Its delimiter table is misaligned.

### HCA PEBB/SEBB v4.12 (draft)

Added on 2026-12-09, after the ratings above. Not rated. It replaces the 2016 PEBB guide and is the Level 3 authority for the `hcaPebb` and `hcaSebb` profiles (RFC 00002, decision 3).

Strengths:

- The current HCA spec for both PEBB and SEBB, in one specification table from ISA to IEA, with the usage of each element.
- Carrier code tables for each program: HD04 plan codes, lines of business, and REF\*38 group IDs.
- Eligibility type codes (REF\*1L), coverage levels (HD05) and maintenance reason codes (INS04).
- Explains the monthly audit file (`030`/`XN`, BGN08=4, coverage starting on the 1st of next month) and the daily changes file.

Weaknesses:

- A working draft: its notes column holds open questions ("Grant to update").
- It contradicts itself in places. ISA11 is `^` in the table but `|` in the header examples. The sponsor name differs between them. HD03 lacks `VIS`. DTP\*303 is used but not defined.
- INS03 lists only `001`, `021`, `024` and `030`: no reinstate (`025`) and no separate cancel.
- Its header examples contain real tax IDs and control numbers. Reference only, like every guide here.

### Cross-check sources added 2026-12-17

Added to cross-check the `x12-834` parser spec ([plan](../plans/x12-834-cross-validation.md)), not to generate test files. Not rated. All three use the CAQH CORE layout or one like it: they give instructions only where they add something, so they can confirm that a segment is used but not that one is absent.

**Indiana IHCP v6.8:**

- Newest, and a Medicaid sender, like WA Medicaid but in another state.
- Gives instructions for 2100A PER, ICM, AMT and LUI (pp. 17–19), 2300 AMT (p. 37), 2310 LX and NM1 (p. 38), 2320 COB, 2330 NM1 and 2700 (p. 39).
- Its "Page #" column is the TR3 page, not the guide's own: cite the page in the guide's footer.
- 77 pages, most of them code lists (languages, counties) and notes for each program.

**IEHP Covered California v1.0:**

- An exchange guide, like WAHBE but in another state.
- Confirms 2100A LUI, DTP\*343 in 2300, and many 2750 reporting categories (N1\*75 with REF\*17, REF\*9V or DTP\*007).
- Its tables come out jumbled when the text is extracted.

**Blue Cross of Idaho v1.3:**

- The only one written by a payer receiving files from employers.
- It has a table for each segment it accepts, covering:
  - 1000C N1 (N101 `BO` or `TV`; N103 `94`, `FI` or `XV`) and 1100C ACT
  - 2100A PER
  - 2300 AMT
  - all of 2310 (LX, NM1, N3, N4, PER, PLA)
- Ten years old.
- It lists a loop 2500 (FSA, flexible spending account). That loop isn't in 005010X220A1, so parts of the guide seem to date from the 4010 version. Treat it as the least reliable of the three.

## Recommendation

1. **Use WAHBE 2025 as the backbone.** Take the file structure, transaction lifecycle, code combinations, business rules and balancing rules from it. Check wahbexchange.org for a 2026 or 2027 edition first.
2. **Use WA Medicaid for variety:** its maintenance code table and its audit-versus-update date rules. Treat it as a second sender profile.
3. **Use Apex and PEBB for employer-plan features:**
   - Apex for COBRA, Medicare, coordination of benefits and primary care providers.
   - PEBB for how full audit files work, disability and relationship codes.
   - Read both for ideas, not as rules.
4. **Drop WAHBE 2021.**
5. **Get the TR3 itself (005010X220A1) for the base structure.** It's licensed through the X12 store. A natural design has three layers: the TR3 structure, then one profile per sender (exchange, Medicaid, employer), then a catalog of scenarios.

## Caveats

- **Don't use the guide examples as known-good output.** Every guide with examples has errors in them, so use them as inspiration only.
- **Don't commit the PDFs.** They contain X12 samples, and the WAHBE guides say "All rights reserved". Under the CLAUDE.md rule against committing third-party X12, keep them out of the repo, either by moving them outside it or adding the folder to `.gitignore`.
