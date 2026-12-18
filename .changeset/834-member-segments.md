---
'@edigami/x12-834': patch
---

Accept the member segments loop 2100A was missing, so files that send them no longer parse with `unknown-segment` issues: PER (phone and email) after the name, ICM (income) after DMG, then up to 7 AMT (policy amounts), at most one HLH (health information) and any number of LUI (languages). Accept up to 9 AMT (coverage amounts) in loop 2300 too, after the DTPs. Read loop 1000C, up to two brokers or TPAs (`N1*BO`, `N1*TV`), with its 1100C, the broker's account (`ACT`), instead of skipping them with an `unsupported-loop` issue. They stay in the loop tree, and the model doesn't map them.
