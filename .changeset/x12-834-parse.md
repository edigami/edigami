---
"@edigami/x12-834": minor
---

Add `parse` and `tryParse`, which read an 834 file into a typed model (RFC 00003, decisions 2 and 5):

- `tryParse(text)` returns `{ value, issues }` and never throws for bad data; `parse(text)` returns `{ value }`, or throws an `X12Error` holding every issue.
- `value.transactionSets` holds one `BenefitEnrollment` per 834 in the file: its `header` (BGN and REF*38), `sponsor` (1000A), `payer` (1000B) and `members` (2000), each with its name, address and demographics (2100A) and its `coverages` (2300). Field names follow the faker's glossary, codes stay as sent, and `D8` dates are ISO strings such as `'2027-01-01'`.
- `benefitEnrollmentSpec`, the `005010X220A1` spec, for `x12-core`'s `matchLoops` when the loop tree is wanted. Each entry cites the HCA companion guide row or the pyx12 map it comes from.

This first version reads the loops the `add-subscriber-alone` fixture uses; the other loops of the guide follow.
