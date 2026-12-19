# @edigami/x12-834

## 0.5.0

### Minor Changes

- 8ef960f: Map more of the data that was kept only in the loop tree into the model:
  - Add `contact` to `Member`: loop 2100A's PER, each type and number pair (PER03–PER08) in file order, for example `TE` telephone or `EM` email. It is left out when the member sends no PER. The new type `Communication` is exported.
  - Add `income` to `Member`: loop 2100A's ICM, with its `frequency` (ICM01, for example `4` monthly) and `amount` (ICM02), and, when sent, `hours` (ICM03), `location` (ICM04) and `salaryGrade` (ICM05). It is left out when the member sends no ICM. The new type `Income` is exported.
  - Add `amounts` to `Member`: loop 2100A's AMTs, each with its `qualifier` (AMT01, for example `D2` a contribution or `B9` a debt) and `amount` (AMT02), in file order. It is left out when the member sends no AMT. The new type `Amount` is exported.
  - Add `health` to `Member`: loop 2100A's HLH, with its `code` (HLH01, for example `T` tobacco use or `N` none) and, when sent, `height` (HLH02) and `weight` (HLH03). It is left out when the member sends no HLH. The new type `HealthInformation` is exported.
  - Add `languages` to `Member`: loop 2100A's LUIs, in file order, each with, when sent, its `qualifier` (LUI01, `LE` for ISO 639), `code` (LUI02, such as `eng`), `description` (LUI03) and `use` (LUI04, for example `7` speaking). It is left out when the member sends no LUI. The new type `Language` is exported.
  - Add `amounts` to `Coverage`: loop 2300's AMTs, in file order, as the same `Amount` type, for example `FK` income or `P3` a premium contribution. It is left out when the coverage sends no AMT.
  - Add `contact` and `change` to `CoverageProvider`: loop 2310's PERs, as the same `Communication` pairs in file order, and its PLA, as `date` (PLA03, an ISO string) and `reason` (PLA05, for example `AI` no reason given). Each is left out when the provider doesn't send it. A PLA03 that isn't a real date is now an `invalid-date` issue, and is kept as sent. The new type `ProviderChange` is exported.
  - Add `serviceTypes` and `references` to `OtherInsurance`: COB04's repetitions, split on ISA11 (for example `1` medical care or `35` dental care), and loop 2320's REFs, each a `qualifier` (REF01, for example `6P` a group number) and an `id` (REF02), in file order. Each is left out when the policy doesn't send it. The new type `ReferenceId` is exported.
  - Add `contact` to `OtherInsurer`: loop 2330's PER, as the same `Communication` pairs, the phone number (`TE`) the guide allows. It is left out when the insurer sends no PER.
  - Add `references` to `Member`: loop 2000's REFs other than REF\*0F, REF\*1L and REF\*F6, which have their own fields, as the same `ReferenceId` type in file order, for example `17` a client reporting category. It is left out when the member sends none.
  - Add `location` to `Address`: N405 and N406, which only loop 2100A sends, as a `qualifier` (`60` an area or `CY` a county) and an `id`. It is left out when N4 sends neither. The new type `Location` is exported.
  - Add `maintenanceEffectiveDate`, `medicaidStart` and `medicaidEnd` to `Member`, from loop 2000's DTP\*303, \*473 and \*474, and `maintenanceEffectiveDate` to `Coverage`, from loop 2300's DTP\*303, a date or an `RD8` period. Each is left out when not sent.
  - Add `employers` to `Member`: up to three 2100D loops, in file order, each with its `entityType` (NM102), its name (NM103–NM107), `idQualifier` and `id` (NM108, `24` an EIN or `34` an SSN, and NM109), its PER's `contactName` (PER02) and `contact` pairs, and its `address` (N3 and N4). It is left out when the member sends no 2100D. The new type `MemberEmployer` is exported.

### Patch Changes

- a7221e1: Read up to three 2100D loops, the member's employer (`NM1*36`, with a `PER`, an `N3` and an `N4`), into the loop tree instead of skipping them with an `unsupported-loop` issue.
- @edigami/x12-core@0.5.0

## 0.4.0

### Minor Changes

- ef38bb2: Add `brokers` to `BenefitEnrollment`: each broker or TPA in loop 1000C, with its `role` (N101 `BO` or `TV`), `name`, `idQualifier` and `id`, and, when loop 1100C sends one, its `account` (ACT01 `number`, ACT06 `secondNumber`). It is left out when the file sends no broker. The new types `Broker` and `BrokerAccount` are exported.
- 46a78e3: Add `providers` to `Coverage`: each provider in loop 2310, in file order, with its `role` (NM101, for example `P3` primary care provider), `entityType` (NM102), `relationship` (NM110), and, when the file sends them, its `name`, `first`, `middle` and `suffix` (NM103–NM107), `idQualifier` and `id` (NM108–NM109), and `address` (N3 and N4). It is left out when the coverage sends no provider. The new type `CoverageProvider` is exported. The provider's PER and PLA stay in the loop tree.
- 7837ebe: Add `otherInsurance` to `Coverage`: each other policy the member holds, from loop 2320, in file order, with its `payerSequence` (COB01, for example `P` primary), `coordination` (COB03), and, when the file sends them, its `policyNumber` (COB02), `start` (DTP*344) and `end` (DTP*345), and its `insurers`: each loop 2330 inside it, with its `entity` (NM101: `36`, `GW` or `IN`), `entityType` (NM102) and, when sent, `name` (NM103), `idQualifier` and `id` (NM108–NM109) and `address` (N3 and N4). Each is left out when the file sends none. The new types `OtherInsurance` and `OtherInsurer` are exported. The REF and COB04 of loop 2320 and the PER of loop 2330 stay in the loop tree.

### Patch Changes

- fbec0eb: Accept the member segments loop 2100A was missing, so files that send them no longer parse with `unknown-segment` issues: PER (phone and email) after the name, ICM (income) after DMG, then up to 7 AMT (policy amounts), at most one HLH (health information) and any number of LUI (languages). Accept up to 9 AMT (coverage amounts) in loop 2300 too, after the DTPs. Read loop 1000C, up to two brokers or TPAs (`N1*BO`, `N1*TV`), with its 1100C, the broker's account (`ACT`), instead of skipping them with an `unsupported-loop` issue. Read loop 2310, a coverage's provider (`LX`, then `NM1`, with up to two `N3`, an `N4`, up to two `PER` and a `PLA`), into the loop tree instead of skipping it with an `unsupported-loop` issue. Read loop 2320, the member's other insurance (`COB`, then up to four `REF` and two `DTP`), with up to three 2330 loops inside it, who provides that insurance (`NM1*36`, `*GW` or `*IN`, with an `N3`, an `N4` and a `PER`), the same way.
- @edigami/x12-core@0.4.0

## 0.3.3

### Patch Changes

- 32e736f: Keep the companion guide citations out of the API docs.
- @edigami/x12-core@0.3.3

## 0.3.2

### Patch Changes

- fddea4c: Accept the header's DTP, the file effective date, and QTY, the control totals, after REF*38. Both are situational in the 005010X220A1 guide, but the spec left them out, so a valid file that sent them got an `unknown-segment` error: "DTP isn't allowed at the top of the transaction set here; allowed: N1, INS". The header DTP's date is now checked like any other.
- @edigami/x12-core@0.3.2

## 0.3.1

### Patch Changes

- 67f2020: Find the types under TypeScript's older `moduleResolution: "node"`. That setting ignores `exports`, so it found no types and reported "Cannot find module". The package.json now also names `types` and `main` at its top level.
- Updated dependencies [67f2020]
  - @edigami/x12-core@0.3.1

## 0.3.0

### Minor Changes

- 17e0b84: Every `@edigami` package now shares one version, and each release publishes all of them, even one with no change. Install the same version of each and they work together. To join `@edigami/x12-core` at 0.3.0, `@edigami/x12-834` goes from 0.1.1 to 0.3.0, so it has no 0.2.0.
- 4cba2b3: `tryParse` and `parse` now report wrong SE, GE and IEA counts and mismatched control numbers. A `truncated` issue's `actual` is the length of the cut file.
- fce412f: Read loop 2200 and INS10 of each member:
  - `member.disabled` (INS10): `true` for `Y`, `false` for any other value sent, left out when INS10 is empty.
  - `member.disabilities` (2200): one `Disability` per DSB, with its `type` (DSB01) and its `start` and `end` (DTP*360 and DTP*361). Left out when the member has none.
  - The `Disability` type is exported.
- 6ae4675: Read loops 2100B and 2100C of each member:
  - `member.incorrect` (2100B, NM1*70): what the member was known as before a correction, with its `name`, and its `ssn` and `demographics` when they changed. 2100A's NM101 is then `74`.
  - `member.mailingAddress` (2100C, NM1*31, N3 and N4): where mail goes, when it isn't the residence `address`.
  - The `IncorrectMember` type is exported.
- 9d228ef: `isBenefitEnrollment` now reads a whole interchange with the delimiters its ISA declares, and is true when its first `ST` is an 834; before, it returned false for any text that starts with `ISA`. A bare transaction set starting with `ST` is still read with the default delimiters `~` and `*`. An interchange whose ISA can't be read (a byte-order mark, or a version other than `00501`) is not recognized.
- 24b66b5: Read every valid fixture, and check codes and dates (RFC 00003, decisions 2 and 6):
  - Members gain `medicarePlan` (INS06-1), `deathDate` (INS12), `medicareClaimNumber` (REF\*F6), `retirementDate` (DTP\*286) and `medicareStart` (DTP\*338). Coverages gain `signatureDate` (DTP\*300) and `clientReportingCategory` (REF\*17, as sent).
  - An `RD8` period is a `DateRange`, `{ start, end }`, where the guide allows one: a coverage's dates and a reporting category's date.
  - BGN08, INS03, DMG03 and HD03 are checked against their code lists (`invalid-code`), and every date the spec lists against the calendar (`invalid-date`). A bad value stays in the model as sent.
  - The code-name tables `actionCodes`, `maintenanceTypeCodes`, `genderCodes` and `insuranceLineCodes` are exported. The model keeps codes as sent, so look a name up there: `insuranceLineCodes.HLT` is `'Health'`.
- 17248b5: Add `parse` and `tryParse`, which read an 834 file into a typed model (RFC 00003, decisions 2 and 5):
  - `tryParse(text)` returns `{ value, issues }` and never throws for bad data; `parse(text)` returns `{ value }`, or throws an `X12Error` holding every issue.
  - `value.transactionSets` holds one `BenefitEnrollment` per 834 in the file: its `header` (BGN and REF*38), `sponsor` (1000A), `payer` (1000B) and `members` (2000), each with its name, address and demographics (2100A) and its `coverages` (2300). Field names follow the faker's glossary, codes stay as sent, and `D8` dates are ISO strings such as `'2027-01-01'`.
  - `benefitEnrollmentSpec`, the `005010X220A1` spec, for `x12-core`'s `matchLoops` when the loop tree is wanted. Each entry cites the HCA companion guide row or the pyx12 map it comes from.
- aaf71d6: Export `X12Error`, `issueKinds` and the types `X12Issue`, `IssueKind` and `ParseResult`, the same ones `@edigami/x12-core` exports. A caller of `parse` can then catch `X12Error` with one import, even when its package manager doesn't let it import `@edigami/x12-core` directly. The package also has a README: what it reads, `parse` and `tryParse`, the issues, the byte-order mark and what v1 doesn't read.
- 99ce4c0: `tryParse` and `parse` read the reporting categories: `LS*2700`, loops 2700 and 2750, and `LE*2700`, after a member's coverages. `member.reportingCategories` holds one entry per LX, in file order, with the N1\*75 `name`, the REF's `referenceQualifier` and `reference`, and the DTP\*007 `date`; it is left out when the member has none. HCA sends Medicare Part D this way. The `ReportingCategory` type is exported.
- a87b324: Recognize the loops v1 doesn't read (RFC 00003, decision 6). These loops are 1000C (TPA or broker), 2100D–H (the member's employer, school, custodial parent, responsible person and drop-off location), 2310 (provider), 2320 (coordination of benefits) and 2330 (its related entity). Each one is reported once as `unsupported-loop`, and its segments are skipped. The rest of the file is read as before.
- 136df79: `tryParse` and `parse` skip a transaction set whose ST03 isn't `005010X220A1`, and a functional group whose GS08 isn't, with one `unsupported-version` issue on that element each time. The file's other transaction sets are still read.

### Patch Changes

- Updated dependencies [17e0b84]
- Updated dependencies [4cba2b3]
- Updated dependencies [24b66b5]
- Updated dependencies [3e2cd37]
- Updated dependencies [15d3f29]
- Updated dependencies [c9e6e9f]
- Updated dependencies [afff2f8]
- Updated dependencies [033c949]
- Updated dependencies [a87b324]
  - @edigami/x12-core@0.3.0

## 0.1.1

### Patch Changes

- Updated dependencies [b984dfd]
  - @edigami/x12-core@0.2.0

## 0.1.0

### Minor Changes

- claim the scope

### Patch Changes

- Updated dependencies
  - @edigami/x12-core@0.1.0
