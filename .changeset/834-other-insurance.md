---
'@edigami/x12-834': minor
---

Add `otherInsurance` to `Coverage`: each other policy the member holds, from loop 2320, in file order, with its `payerSequence` (COB01, for example `P` primary), `coordination` (COB03), and, when the file sends them, its `policyNumber` (COB02), `start` (DTP*344) and `end` (DTP*345), and its `insurers`: each loop 2330 inside it, with its `entity` (NM101: `36`, `GW` or `IN`), `entityType` (NM102) and, when sent, `name` (NM103), `idQualifier` and `id` (NM108–NM109) and `address` (N3 and N4). Each is left out when the file sends none. The new types `OtherInsurance` and `OtherInsurer` are exported. The REF and COB04 of loop 2320 and the PER of loop 2330 stay in the loop tree.
