---
"@edigami/x12-core": minor
---

Add the issue types that parsers report instead of throwing (RFC 00003, decision 5):

- `X12Issue`: one problem in a file, with its `kind`, `severity`, `segment`, `element`, `loop`, `expected`, `allowed`, `actual`, `message` and its position (`offset`, `segmentNumber`, `transactionSetSegmentNumber`). `severity` is always `'error'` for now.
- `IssueKind` and `issueKinds`: every kind of issue, the fixtures' `.error.json` kinds plus `invalid-delimiters`, `invalid-isa-length`, `unsupported-version`, `unsupported-loop` and `invalid-date`.
- `X12Error`: what `parse` throws, holding the whole issue list.
