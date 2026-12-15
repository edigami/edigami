---
'@edigami/x12-834': minor
---

Read every valid fixture, and check codes and dates (RFC 00003, decisions 2 and 6):

- Members gain `medicarePlan` (INS06-1), `deathDate` (INS12), `medicareClaimNumber` (REF\*F6), `retirementDate` (DTP\*286) and `medicareStart` (DTP\*338). Coverages gain `signatureDate` (DTP\*300) and `clientReportingCategory` (REF\*17, as sent).
- An `RD8` period is a `DateRange`, `{ start, end }`, where the guide allows one: a coverage's dates and a reporting category's date.
- BGN08, INS03, DMG03 and HD03 are checked against their code lists (`invalid-code`), and every date the spec lists against the calendar (`invalid-date`). A bad value stays in the model as sent.
- The code-name tables `actionCodes`, `maintenanceTypeCodes`, `genderCodes` and `insuranceLineCodes` are exported. The model keeps codes as sent, so look a name up there: `insuranceLineCodes.HLT` is `'Health'`.
