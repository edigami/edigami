---
'@edigami/x12-834': minor
---

Map more of the data that was kept only in the loop tree into the model:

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
