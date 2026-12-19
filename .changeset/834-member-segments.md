---
'@edigami/x12-834': patch
---

Accept the member segments loop 2100A was missing, so files that send them no longer parse with `unknown-segment` issues: PER (phone and email) after the name, ICM (income) after DMG, then up to 7 AMT (policy amounts), at most one HLH (health information) and any number of LUI (languages). Accept up to 9 AMT (coverage amounts) in loop 2300 too, after the DTPs. Read loop 1000C, up to two brokers or TPAs (`N1*BO`, `N1*TV`), with its 1100C, the broker's account (`ACT`), instead of skipping them with an `unsupported-loop` issue. Read loop 2310, a coverage's provider (`LX`, then `NM1`, with up to two `N3`, an `N4`, up to two `PER` and a `PLA`), into the loop tree instead of skipping it with an `unsupported-loop` issue. Read loop 2320, the member's other insurance (`COB`, then up to four `REF` and two `DTP`), with up to three 2330 loops inside it, who provides that insurance (`NM1*36`, `*GW` or `*IN`, with an `N3`, an `N4` and a `PER`), the same way.
