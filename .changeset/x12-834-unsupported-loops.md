---
'@edigami/x12-834': minor
---

Recognize the loops v1 doesn't read (RFC 00003, decision 6). These loops are 1000C (TPA or broker), 2100D–H (the member's employer, school, custodial parent, responsible person and drop-off location), 2310 (provider), 2320 (coordination of benefits) and 2330 (its related entity). Each one is reported once as `unsupported-loop`, and its segments are skipped. The rest of the file is read as before.
