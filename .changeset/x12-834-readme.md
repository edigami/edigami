---
'@edigami/x12-834': minor
---

Export `X12Error`, `issueKinds` and the types `X12Issue`, `IssueKind` and `ParseResult`, the same ones `@edigami/x12-core` exports. A caller of `parse` can then catch `X12Error` with one import, even when its package manager doesn't let it import `@edigami/x12-core` directly. The package also has a README: what it reads, `parse` and `tryParse`, the issues, the byte-order mark and what v1 doesn't read.
