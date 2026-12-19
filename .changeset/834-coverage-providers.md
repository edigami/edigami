---
'@edigami/x12-834': minor
---

Add `providers` to `Coverage`: each provider in loop 2310, in file order, with its `role` (NM101, for example `P3` primary care provider), `entityType` (NM102), `relationship` (NM110), and, when the file sends them, its `name`, `first`, `middle` and `suffix` (NM103–NM107), `idQualifier` and `id` (NM108–NM109), and `address` (N3 and N4). It is left out when the coverage sends no provider. The new type `CoverageProvider` is exported. The provider's PER and PLA stay in the loop tree.
