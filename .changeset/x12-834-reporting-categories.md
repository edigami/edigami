---
'@edigami/x12-834': minor
---

`tryParse` and `parse` read the reporting categories: `LS*2700`, loops 2700 and 2750, and `LE*2700`, after a member's coverages. `member.reportingCategories` holds one entry per LX, in file order, with the N1\*75 `name`, the REF's `referenceQualifier` and `reference`, and the DTP\*007 `date`; it is left out when the member has none. HCA sends Medicare Part D this way. The `ReportingCategory` type is exported.
